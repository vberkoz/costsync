# CostSync

Offline-first Progressive Web App for expense and income tracking with AWS backend synchronization.

**Live:** https://costsync.vberkoz.com

## Features

- 📱 Progressive Web App (installable on mobile/desktop)
- 🔄 Offline-first with automatic sync
- 💰 Track expenses and income with categories
- 📅 Filter by date
- 🔐 AWS Cognito authentication
- ☁️ Cloud backup with DynamoDB

## Tech Stack

**Frontend:** Vanilla JavaScript, IndexedDB, Service Worker, esbuild  
**Backend:** AWS Lambda, DynamoDB, API Gateway, Cognito  
**Hosting:** S3 + CloudFront

## Quick Start

### Local Development
```bash
cd frontend
python3 -m http.server 8000
```
Open http://localhost:8000

### Build & Deploy
```bash
cd frontend
npm run build
./deploy.sh
```

See [CONTEXT.md](CONTEXT.md) for detailed documentation.

## Project Structure

```
costsync/
├── frontend/          # PWA frontend
│   ├── src/          # JavaScript modules
│   ├── css/          # Styles
│   ├── icons/        # SVG icons
│   └── dist/         # Build output
├── lambda/           # AWS Lambda functions
└── scripts/          # Utility scripts
```

## License

MIT
