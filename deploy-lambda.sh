#!/bin/bash
set -e

cd lambda/sync
npm install
zip -r function.zip index.js package.json node_modules/
aws lambda update-function-configuration --function-name costsync-sync --runtime nodejs22.x --region us-east-1 --profile basil
aws lambda update-function-code --function-name costsync-sync --zip-file fileb://function.zip --region us-east-1 --profile basil
