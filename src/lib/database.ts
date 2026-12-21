import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI as string;

if (!MONGODB_URI) {
	throw new Error('Please define the MONGODB_URI environment variable inside .env.local');
}

interface MongooseCache {
	conn: typeof mongoose | null;
	promise: Promise<typeof mongoose> | null;
}

const globalForMongoose = globalThis as typeof globalThis & {
	__c4fMongooseCache?: MongooseCache;
};

const cached: MongooseCache = globalForMongoose.__c4fMongooseCache ?? {
	conn: null,
	promise: null,
};
globalForMongoose.__c4fMongooseCache = cached;

async function dbConnect() {
	if (cached.conn) {
		return cached.conn;
	}

	if (!cached.promise) {
		const opts = {
			bufferCommands: false,
		};

		cached.promise = mongoose
			.connect(MONGODB_URI, opts)
			.catch((error) => {
				console.error('MongoDB connection error:', error);
				cached.promise = null;
				throw error;
			});
	}

	const mongooseInstance = await cached.promise;
	cached.conn = mongooseInstance;
	return mongooseInstance;
}

export default dbConnect;
