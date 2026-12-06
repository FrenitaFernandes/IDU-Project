require('dotenv').config();

const { MongoClient } = require('mongodb');

async function testDatabaseConnection() {
    const client = new MongoClient(
        process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
        { serverSelectionTimeoutMS: 5000 }
    );

    try {
        await client.connect();
        await client.db(process.env.MONGODB_DB || 'internship_management').command({ ping: 1 });
        console.log('Connected to MongoDB successfully!');
    } catch (err) {
        console.error('MongoDB connection failed:', err.message);
        process.exitCode = 1;
    } finally {
        await client.close();
    }
}

testDatabaseConnection();
