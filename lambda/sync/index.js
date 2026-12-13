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
  console.log('Event:', JSON.stringify(event, null, 2));
  
  try {
    // Handle OPTIONS for CORS preflight
    if (event.httpMethod === 'OPTIONS') {
      return { statusCode: 200, headers, body: '' };
    }
    
    const userId = event.requestContext?.authorizer?.claims?.sub;
    console.log('UserId:', userId);
    
    if (!userId) {
      console.error('No userId found in request');
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Unauthorized' }) };
    }
    
    const body = event.body ? JSON.parse(event.body) : {};
    const queryParams = event.queryStringParameters || {};
    
    console.log('Method:', event.httpMethod, 'Body:', JSON.stringify(body), 'Query:', queryParams);
    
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
  console.log(`[syncCosts] Syncing ${costs.length} costs for user ${userId}`);
  
  for (const cost of costs) {
    console.log(`[syncCosts] Processing cost:`, JSON.stringify(cost));
    
    const item = {
      userId,
      id: cost.id,
      version: cost.version || Date.now(),
      deleted: cost.deleted || false
    };
    
    // Handle settings record
    if (cost.isSettings) {
      item.isSettings = true;
      item.categories = cost.categories || [];
    } else {
      // Handle regular cost record
      item.title = cost.title;
      item.description = cost.description;
      item.category = cost.category;
      item.amount = cost.amount;
      item.timestamp = cost.timestamp;
    }
    
    await docClient.send(new PutCommand({
      TableName: TABLE_NAME,
      Item: item
    }));
  }
  
  console.log(`[syncCosts] Successfully synced ${costs.length} costs`);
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
  
  console.log(`[getCosts] Fetching costs for user ${userId}, since: ${sinceTime}, from: ${fromTime}`);
  
  const result = await docClient.send(new QueryCommand({
    TableName: TABLE_NAME,
    KeyConditionExpression: 'userId = :userId',
    ExpressionAttributeValues: {
      ':userId': userId
    }
  }));
  
  console.log(`[getCosts] Found ${result.Items?.length || 0} total items in DB`);
  
  // Filter: modified after sinceTime (or all if first sync), within date range
  // Always include deleted items regardless of version to ensure frontend can remove stale data
  const filteredCosts = (result.Items || []).filter(item => {
    if (item.deleted) {
      console.log('[getCosts] Including deleted item:', item.id, 'version:', item.version);
      return true;
    }
    if (sinceTime > 0 && item.version <= sinceTime) return false;
    // Don't filter settings by timestamp
    if (item.isSettings) return true;
    if (fromTime && item.timestamp < fromTime) return false;
    return true;
  });
  
  console.log(`[getCosts] Returning ${filteredCosts.length} filtered costs (deleted: ${filteredCosts.filter(c => c.deleted).length})`);
  console.log('[getCosts] Deleted items:', filteredCosts.filter(c => c.deleted).map(c => ({ id: c.id, version: c.version })));
  
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ costs: filteredCosts })
  };
}
