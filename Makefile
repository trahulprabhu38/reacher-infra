DOCKER_USER=trahulprabhu38
BACKEND_IMAGE=$(DOCKER_USER)/reacher-backend
FRONTEND_IMAGE=$(DOCKER_USER)/reacher-frontend
TAG=latest

.PHONY: build push all

build:
	docker build -t $(BACKEND_IMAGE):$(TAG) ./backend
	docker build -t $(FRONTEND_IMAGE):$(TAG) ./frontend

push:
	docker push $(BACKEND_IMAGE):$(TAG)
	docker push $(FRONTEND_IMAGE):$(TAG)

all: build push
