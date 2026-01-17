import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, DeleteCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.TABLE_NAME;

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
};

export const handler = async (event) => {
  try {
    // Handle OPTIONS for CORS preflight
    if (event.httpMethod === 'OPTIONS') {
      return { statusCode: 200, headers, body: '' };
    }
    
    const userId = event.requestContext?.authorizer?.claims?.sub;
    if (!userId) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Unauthorized' }) };
    }
    
    const body = event.body ? JSON.parse(event.body) : {};
    const queryParams = event.queryStringParameters || {};
    
    if (event.httpMethod === 'POST') {
      return await syncCosts(userId, body);
    } else if (event.httpMethod === 'GET') {
      return await getCosts(userId, queryParams);
    }
    
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  } catch (error) {
    console.error('Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message })
    };
  }
};

async function syncCosts(userId, data) {
  const { costs = [] } = data;
  
  for (const cost of costs) {
    await docClient.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        userId,
        id: cost.id,
        title: cost.title,
        description: cost.description,
        category: cost.category,
        amount: cost.amount,
        timestamp: cost.timestamp,
        version: cost.version || Date.now(),
        deleted: cost.deleted || false
      }
    }));
  }
  
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ synced: costs.length })
  };
}

async function getCosts(userId, queryParams) {
  const { since = '0', from } = queryParams || {};
  const sinceTime = parseInt(since);
  const fromTime = from ? parseInt(from) : null;
  
  const result = await docClient.send(new QueryCommand({
    TableName: TABLE_NAME,
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: {
      ':userId': userId
    }
  }));
  
  // Filter: not deleted, modified after sinceTime (or all if first sync), within date range
  const filteredCosts = (result.Items || []).filter(item => {
    if (item.deleted) return false;
    if (sinceTime > 0 && item.version <= sinceTime) return false;
    if (fromTime && item.timestamp < fromTime) return false;
    return true;
  });
  
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ costs: filteredCosts })
  };
}
