const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');

const client = new DynamoDBClient({ region: 'us-east-1' });
const docClient = DynamoDBDocumentClient.from(client);

const TABLE_NAME = 'costsync-costs';

async function updateAmounts() {
  try {
    const scanResult = await docClient.send(new ScanCommand({
      TableName: TABLE_NAME
    }));

    console.log(`Found ${scanResult.Items.length} items`);

    for (const item of scanResult.Items) {
      if (item.amount > 0) {
        console.log(`Updating item ${item.id}: ${item.amount} -> ${-item.amount}`);
        
        await docClient.send(new UpdateCommand({
          TableName: TABLE_NAME,
          Key: {
            userId: item.userId,
            id: item.id
          },
          UpdateExpression: 'SET amount = :amount',
          ExpressionAttributeValues: {
            ':amount': -item.amount
          }
        }));
      }
    }

    console.log('Update complete!');
  } catch (error) {
    console.error('Error:', error);
  }
}

updateAmounts();
