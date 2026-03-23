from fastapi import FastAPI, UploadFile, File, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import pandas as pd
import httpx
import asyncio
import io
import uuid
from typing import Dict, Any, List, Optional
import os

app = FastAPI(title="Email Verifier API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

REACHER_URL = os.getenv("REACHER_URL", "https://reacher.valura.co.in")
REACHER_API_KEY = os.getenv("REACHER_API_KEY", "")
CONCURRENCY = int(os.getenv("CONCURRENCY", "5"))

jobs: Dict[str, Any] = {}


async def check_email(client: httpx.AsyncClient, email: str) -> dict:
    try:
        headers = {"Content-Type": "application/json"}
        if REACHER_API_KEY:
            headers["Authorization"] = REACHER_API_KEY

        resp = await client.post(
            f"{REACHER_URL}/v0/check_email",
            json={"to_email": email},
            headers=headers,
            timeout=30.0,
        )
        data = resp.json()
        smtp = data.get("smtp") or {}
        mx = data.get("mx") or {}
        misc = data.get("misc") or {}

        return {
            "email": email,
            "is_reachable": data.get("is_reachable", "unknown"),
            "is_deliverable": smtp.get("is_deliverable", False),
            "is_catch_all": smtp.get("is_catch_all", False),
            "is_disabled": smtp.get("is_disabled", False),
            "mx_found": mx.get("accepts_mail", False),
            "smtp_error": str(smtp.get("smtp_error", "") or ""),
            "misc_error": str(misc.get("error", "") or ""),
        }
    except Exception as e:
        return {
            "email": email,
            "is_reachable": "error",
            "is_deliverable": False,
            "is_catch_all": False,
            "is_disabled": False,
            "mx_found": False,
            "smtp_error": "",
            "misc_error": str(e),
        }


async def process_job(job_id: str, emails: List[str]):
    jobs[job_id]["status"] = "processing"
    total = len(emails)
    results = []
    semaphore = asyncio.Semaphore(CONCURRENCY)

    async def bounded_check(client: httpx.AsyncClient, email: str):
        async with semaphore:
            result = await check_email(client, email)
            results.append(result)
            processed = len(results)
            jobs[job_id]["processed"] = processed
            jobs[job_id]["progress"] = round(processed / total * 100, 1)

    async with httpx.AsyncClient() as client:
        tasks = [bounded_check(client, email) for email in emails]
        await asyncio.gather(*tasks)

    jobs[job_id]["results"] = results
    jobs[job_id]["status"] = "completed"
    jobs[job_id]["progress"] = 100


@app.post("/upload")
async def upload_csv(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")

    contents = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {e}")

    email_col = None
    for col in df.columns:
        if "email" in col.lower():
            email_col = col
            break

    if email_col is None:
        raise HTTPException(
            status_code=400,
            detail=f"No email column found. Columns found: {list(df.columns)}",
        )

    emails = df[email_col].dropna().str.strip().tolist()
    emails = [e for e in emails if e]

    if not emails:
        raise HTTPException(status_code=400, detail="No valid emails found in CSV.")

    # Store original row data keyed by email so we can merge it back on download
    original_data: Dict[str, dict] = {}
    for _, row in df.iterrows():
        email = str(row[email_col]).strip()
        if email:
            original_data[email] = row.to_dict()

    job_id = str(uuid.uuid4())
    jobs[job_id] = {
        "id": job_id,
        "status": "queued",
        "total": len(emails),
        "processed": 0,
        "progress": 0.0,
        "results": [],
        "filename": file.filename,
        "original_data": original_data,
    }

    background_tasks.add_task(process_job, job_id, emails)

    return {"job_id": job_id, "total": len(emails), "filename": file.filename}


@app.get("/job/{job_id}/status")
async def get_job_status(job_id: str):
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    job = jobs[job_id]
    return {
        "id": job["id"],
        "status": job["status"],
        "total": job["total"],
        "processed": job["processed"],
        "progress": job["progress"],
        "filename": job["filename"],
    }


@app.get("/job/{job_id}/results")
async def get_job_results(job_id: str, page: int = 1, per_page: int = 50, filter: Optional[str] = None, search: Optional[str] = None):
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    job = jobs[job_id]
    results = job.get("results", [])

    if filter and filter != "all":
        results = [r for r in results if r.get("is_reachable") == filter]

    if search:
        search_lower = search.lower()
        results = [r for r in results if search_lower in r.get("email", "").lower()]

    total = len(results)
    start = (page - 1) * per_page
    end = start + per_page

    return {
        "results": results[start:end],
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": max(1, (total + per_page - 1) // per_page),
        "job_status": job["status"],
        "job_processed": job["processed"],
        "job_total": job["total"],
        "job_progress": job["progress"],
    }


@app.get("/job/{job_id}/download")
async def download_csv(job_id: str, status: Optional[str] = None):
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    job = jobs[job_id]
    if not job.get("results"):
        raise HTTPException(status_code=400, detail="No results available yet.")

    results = job["results"]
    if status and status != "all":
        results = [r for r in results if r.get("is_reachable") == status]

    original_data = job.get("original_data", {})
    verification_cols = ["is_reachable", "is_deliverable", "is_catch_all", "is_disabled", "mx_found", "smtp_error", "misc_error"]

    merged_rows = []
    for result in results:
        email = result["email"]
        row = original_data.get(email, {"email": email}).copy()
        for col in verification_cols:
            row[col] = result.get(col, "")
        merged_rows.append(row)

    df = pd.DataFrame(merged_rows)
    output = io.StringIO()
    df.to_csv(output, index=False)
    output.seek(0)

    label = status if status and status != "all" else "all"
    filename = f"{label}_{job_id[:8]}.csv"

    return StreamingResponse(
        io.BytesIO(output.getvalue().encode()),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@app.get("/health")
async def health():
    return {"status": "ok"}
