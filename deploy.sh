#!/bin/bash

set -e

STACK_NAME="costsync-stack"
REGION="us-east-1"
PROFILE="basil"
DOMAIN="costsync.vberkoz.com"

# Get Hosted Zone ID for vberkoz.com
echo "Getting Hosted Zone ID..."
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones-by-name \
  --profile $PROFILE \
  --query "HostedZones[?Name=='vberkoz.com.'].Id" \
  --output text | cut -d'/' -f3)

if [ -z "$HOSTED_ZONE_ID" ]; then
  echo "Error: Could not find hosted zone for vberkoz.com"
  exit 1
fi

echo "Hosted Zone ID: $HOSTED_ZONE_ID"

echo "Deploying CloudFormation stack..."
aws cloudformation deploy \
  --template-file infrastructure/cloudformation.yaml \
  --stack-name $STACK_NAME \
  --region $REGION \
  --profile $PROFILE \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    AppName=costsync \
    DomainName=$DOMAIN \
    HostedZoneId=$HOSTED_ZONE_ID

echo "Getting stack outputs..."
BUCKET_NAME=$(aws cloudformation describe-stacks \
  --stack-name $STACK_NAME \
  --region $REGION \
  --profile $PROFILE \
  --query 'Stacks[0].Outputs[?OutputKey==`WebsiteBucketName`].OutputValue' \
  --output text)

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

echo "Updating frontend configuration..."
sed -i.bak "s|userPoolId: ''|userPoolId: '$USER_POOL_ID'|g" frontend/js/auth.js
sed -i.bak "s|clientId: ''|clientId: '$CLIENT_ID'|g" frontend/js/auth.js
sed -i.bak "s|apiEndpoint: ''|apiEndpoint: '$API_ENDPOINT'|g" frontend/js/api.js

echo "Updating Lambda function..."
cd lambda/sync
zip -r function.zip index.js package.json ../shared/
aws lambda update-function-code \
  --function-name costsync-sync \
  --zip-file fileb://function.zip \
  --region $REGION \
  --profile $PROFILE
rm function.zip
cd ../..

echo "Deploying frontend to S3..."
aws s3 sync frontend/ s3://$BUCKET_NAME/ \
  --region $REGION \
  --profile $PROFILE \
  --delete \
  --exclude "*.bak"

echo "Invalidating CloudFront cache..."
aws cloudfront create-invalidation \
  --distribution-id EPPPG3ABVHHDO \
  --paths "/*" \
  --profile $PROFILE

echo "Deployment complete!"
echo "Website URL: https://$DOMAIN"
echo "User Pool ID: $USER_POOL_ID"
echo "Client ID: $CLIENT_ID"
echo "API Endpoint: $API_ENDPOINT"
