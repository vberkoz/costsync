#!/bin/bash

set -e

STACK_NAME="costsync-stack"
REGION="us-east-1"
PROFILE="basil"

echo "Getting stack outputs..."
USER_POOL_ID=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --profile $PROFILE \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolId`].OutputValue' \
  --output text)

CLIENT_ID=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --profile $PROFILE \
  --query 'Stacks[0].Outputs[?OutputKey==`UserPoolClientId`].OutputValue' \
  --output text)

API_ENDPOINT=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --profile $PROFILE \
  --query 'Stacks[0].Outputs[?OutputKey==`ApiEndpoint`].OutputValue' \
  --output text)

BUCKET_NAME=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --profile $PROFILE \
  --query 'Stacks[0].Outputs[?OutputKey==`WebsiteBucketName`].OutputValue' \
  --output text)

echo "User Pool ID: $USER_POOL_ID"
echo "Client ID: $CLIENT_ID"
echo "API Endpoint: $API_ENDPOINT"

echo "Updating auth.js..."
sed -i.bak "s|userPoolId: '[^']*'|userPoolId: '$USER_POOL_ID'|g" frontend/js/auth.js
sed -i.bak "s|clientId: '[^']*'|clientId: '$CLIENT_ID'|g" frontend/js/auth.js

echo "Updating api.js..."
sed -i.bak "s|apiEndpoint: '[^']*'|apiEndpoint: '$API_ENDPOINT'|g" frontend/js/api.js

echo "Updating app.js..."
sed -i.bak "s|userPoolId: '[^']*'|userPoolId: '$USER_POOL_ID'|g" frontend/js/app.js
sed -i.bak "s|clientId: '[^']*'|clientId: '$CLIENT_ID'|g" frontend/js/app.js
sed -i.bak "s|apiEndpoint: '[^']*'|apiEndpoint: '$API_ENDPOINT'|g" frontend/js/app.js

echo "Uploading to S3..."
aws s3 sync frontend/ s3://$BUCKET_NAME/ \
  --region $REGION \
  --profile $PROFILE \
  --delete \
  --exclude "*.bak"

echo "Configuration updated and deployed!"
