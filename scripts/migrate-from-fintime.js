import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand, PutCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { fromIni } from '@aws-sdk/credential-provider-ini';

const client = new DynamoDBClient({ 
  region: 'us-east-1',
  credentials: fromIni({ profile: 'basil' })
});
const docClient = DynamoDBDocumentClient.from(client);

const SOURCE_TABLE = 'fintime';
const TARGET_TABLE = 'costsync-costs';
const MAX_ITEMS = 100;
const TARGET_USER_ID = '24481468-a021-70cf-2492-4c9a5d0bd82e';

const categoryMap = {
  'travel': 'Travel',
  'service': 'Service',
  'food': 'Food',
  'health': 'Health',
  'education': 'Education',
  'utilities': 'Utilities',
  'charity': 'Charity',
  'clothes': 'Clothes',
  'wants': 'Wants',
  'household': 'Household',
  'investing': 'Investing',
  'reserving': 'Reserving',
  'development': 'Development'
};

async function migrateData() {
  console.log('Starting migration from fintime to costsync...');
  
  // Step 1: Delete all existing data
  console.log('\nStep 1: Deleting existing data...');
  let deletedCount = 0;
  let lastEvaluatedKey = undefined;
  
  do {
    const scanResult = await docClient.send(new ScanCommand({
      TableName: TARGET_TABLE,
      ExclusiveStartKey: lastEvaluatedKey
    }));
    
    for (const item of scanResult.Items || []) {
      await docClient.send(new DeleteCommand({
        TableName: TARGET_TABLE,
        Key: { userId: item.userId, id: item.id }
      }));
      deletedCount++;
    }
    
    lastEvaluatedKey = scanResult.LastEvaluatedKey;
  } while (lastEvaluatedKey);
  
  console.log(`Deleted ${deletedCount} items.`);
  
  // Step 2: Collect all valid items
  console.log('\nStep 2: Scanning fintime table...');
  const allItems = [];
  lastEvaluatedKey = undefined;
  
  do {
    const scanResult = await docClient.send(new ScanCommand({
      TableName: SOURCE_TABLE,
      ExclusiveStartKey: lastEvaluatedKey
    }));
    
    for (const item of scanResult.Items || []) {
      if (item.data?.fundsAmount && item.PK?.startsWith('USER#')) {
        const timestamp = new Date(item.data.endDate).getTime();
        allItems.push({ item, timestamp });
      }
    }
    
    lastEvaluatedKey = scanResult.LastEvaluatedKey;
  } while (lastEvaluatedKey);
  
  console.log(`Found ${allItems.length} valid items.`);
  
  // Step 3: Sort and take most recent
  allItems.sort((a, b) => b.timestamp - a.timestamp);
  const itemsToMigrate = allItems.slice(0, MAX_ITEMS);
  
  console.log(`\nStep 3: Migrating ${itemsToMigrate.length} most recent items...`);
  
  let migratedCount = 0;
  
  for (const { item, timestamp } of itemsToMigrate) {
    const skParts = item.SK.split('#');
    const id = item.data.activityId || skParts[2];
    const amount = parseFloat(item.data.fundsAmount);
    const finalAmount = item.data.fundsDirection === 'income' ? amount : -amount;
    
    const costItem = {
      userId: TARGET_USER_ID,
      id,
      title: item.data.activityName || 'Imported',
      description: item.data.activityNotes || '',
      category: categoryMap[item.data.activityCategory] || 'Household',
      amount: finalAmount,
      timestamp,
      version: Date.now(),
      deleted: false
    };
    
    await docClient.send(new PutCommand({
      TableName: TARGET_TABLE,
      Item: costItem
    }));
    
    migratedCount++;
    if (migratedCount % 10 === 0) {
      console.log(`Migrated ${migratedCount}/${itemsToMigrate.length}...`);
    }
  }
  
  console.log(`\nMigration complete! Migrated ${migratedCount} items.`);
}

migrateData().catch(console.error);
