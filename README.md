# CloudShipX

A deployment prototype with a GitHub intake service, a Redis build queue, and an S3-backed worker.

The hosted frontend is a preview. End-to-end deployment requires Redis and your own S3 bucket.

## Architecture

```mermaid
graph TD
    User[User] -->|Submit Repo URL| GenericFrontend[Frontend UI]
    GenericFrontend -->|POST /deploy| UploadService[Upload Service]
    
    subgraph "Backend Services"
        UploadService -->|1. Clone Repo| LocalStorage[Local Storage]
        UploadService -->|2. Upload Source| S3Source["AWS S3 (Source Bucket)"]
        UploadService -->|3. Push Job ID| RedisQueue["Redis Queue (build-queue)"]
        
        DeploymentService[Deployment Service] -->|4. Poll Job| RedisQueue
        DeploymentService -->|5. Download Source| S3Source
        DeploymentService -->|6. Build Project| BuildEnv[Build Environment]
        BuildEnv -->|npm install && run build| BuildArtifacts[Build Artifacts]
        DeploymentService -->|7. Upload Dist| S3Dist["AWS S3 (Dist Bucket)"]
    end

    DeploymentService -->|Update Status| RedisStatus[Redis Status Store]
    UploadService -->|Set Initial Status| RedisStatus
    GenericFrontend -->|Poll Status| RedisStatus
```

## Run the regression tests

Use Node.js 22.18 or later. These tests use a local process and simulated storage. They need neither Redis nor AWS credentials.

```sh
git clone https://github.com/aryansanganti/CloudShipX_Deployment-App-AWS-S3.git
cd CloudShipX_Deployment-App-AWS-S3/Deployement-Ser
npm test
```

A successful build stays in `building` until its artifacts have uploaded. A non-zero build exit or storage error transitions to `failed`. In the failing-build test, the artifact upload is never called.

## Try the local pipeline

Run Redis and create an S3 bucket you control. Use a local AWS profile or environment credentials. Set `AWS_S3_BUCKET` and, if needed, `AWS_ENDPOINT`, `AWS_REGION`, and `REDIS_URL` in both service terminals.

```sh
# Terminal 1, at the project root
npm ci
npm start

# Terminal 2, at the project root
cd Deployement-Ser
npm ci
npm start
```

1. POST a JSON object with a `repoUrl` for a trusted GitHub project to `http://127.0.0.1:3000/deploy`.
2. Fetch `http://127.0.0.1:3000/status?id=YOUR_ID`. Valid states include `uploaded`, `building`, `deployed`, and `failed`.
3. For a successful build, find the files under `dist/YOUR_ID/` in the bucket. A failed build reports `failed` and its process error appears in the worker log.

The upload service binds to localhost. The worker executes project build commands, so use repositories you control in an isolated environment.
