#!/bin/bash

set -e

cd frontend
npm run build

cd ../lambda/sync
npm install
zip -r function.zip index.js node_modules/
aws lambda update-function-code --function-name costsync-sync --zip-file fileb://function.zip --profile basil --no-cli-pager

cd ../../frontend
aws s3 sync . s3://costsync-website-653268860643/ --profile basil --delete --cache-control "no-cache" --exclude "node_modules/*" --exclude "src/*" --exclude "css/*" --exclude ".DS_Store" --exclude "*.bak" --no-cli-pager

aws cloudfront create-invalidation --distribution-id EPPPG3ABVHHDO --paths "/*" --profile basil --query 'Invalidation.Id' --output text --no-cli-pager

echo "Deployment complete!"
