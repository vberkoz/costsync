#!/bin/bash

set -e

REGION="us-east-1"
PROFILE="basil"
FUNCTION_NAME="costsync-sync"

echo "Installing dependencies..."
npm install

echo "Creating deployment package..."
rm -f function.zip
zip -r function.zip index.js package.json node_modules/

echo "Updating Lambda function..."
aws lambda update-function-code \
  --function-name $FUNCTION_NAME \
  --zip-file fileb://function.zip \
  --region $REGION \
  --profile $PROFILE

echo "Lambda function updated successfully!"
