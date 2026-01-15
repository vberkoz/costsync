import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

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
    const userId = event.requestContext?.authorizer?.claims?.sub;
    if (!userId) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Unauthorized' }) };
    }
    
    const body = event.body ? JSON.parse(event.body) : {};
    
    if (event.httpMethod === 'POST') {
      return await syncCosts(userId, body);
    } else if (event.httpMethod === 'GET') {
      return await getCosts(userId);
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
        timestamp: cost.timestamp
      }
    }));
  }
  
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ synced: costs.length })
  };
}

async function getCosts(userId) {
  const result = await docClient.send(new QueryCommand({
    TableName: TABLE_NAME,
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: {
      ':userId': userId
    }
  }));
  
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ costs: result.Items || [] })
  };
}
