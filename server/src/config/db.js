import dns from 'node:dns';
import mongoose from 'mongoose';

const FALLBACK_DNS_SERVERS = ['8.8.8.8', '8.8.4.4', '1.1.1.1'];
const SRV_DNS_ERROR_CODES = new Set(['ECONNREFUSED', 'ETIMEOUT', 'ESERVFAIL', 'EREFUSED', 'ENOTFOUND']);

const formatSafeMongoError = (error, uri) => {
  const errorType = error instanceof Error ? error.name : 'Unknown error';
  const errorMessage = error instanceof Error ? error.message : String(error);
  const safeErrorMessage = errorMessage
    .replace(uri, '[MongoDB URI redacted]')
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[MongoDB URI redacted]');

  return { errorType, safeErrorMessage };
};

const isSrvDnsError = (error) => {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const isSrvSyscall = error.syscall === 'querySrv' || error.syscall === 'queryTxt';
  const hasSrvMessage = typeof error.message === 'string' && /\bquery(?:Srv|Txt)\b/i.test(error.message);

  if (!isSrvSyscall && !hasSrvMessage) {
    return false;
  }

  return !error.code || SRV_DNS_ERROR_CODES.has(error.code);
};

const getConfiguredDnsServers = () => {
  const raw = process.env.MONGO_DNS_SERVERS?.trim();
  if (!raw) {
    return null;
  }

  const servers = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  return servers.length > 0 ? servers : null;
};

let cachedConnectionPromise = null;

const connectWithSrvFallback = async (uri, allowDnsFallback) => {
  const options = {
    serverSelectionTimeoutMS: 10000,
  };

  try {
    await mongoose.connect(uri, options);
  } catch (error) {
    if (!allowDnsFallback || !isSrvDnsError(error)) {
      throw error;
    }

    // Node's c-ares resolver can default to 127.0.0.1 on Windows and refuse SRV queries.
    dns.setServers(FALLBACK_DNS_SERVERS);
    await mongoose.connect(uri, options);
  }
};

/**
 * Connects Mongoose to MongoDB Atlas with connection caching for serverless runtimes,
 * falling back to public DNS resolvers when Node's default resolver fails SRV/TXT discovery.
 */
export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (cachedConnectionPromise) {
    return cachedConnectionPromise;
  }

  const uri = process.env.MONGO_URI?.trim();

  if (!uri) {
    throw new Error('MONGO_URI is not set. Add it to your environment variables before starting the API.');
  }

  const isSrvUri = /^mongodb\+srv:\/\//i.test(uri);
  const configuredDnsServers = getConfiguredDnsServers();

  cachedConnectionPromise = (async () => {
    try {
      if (isSrvUri && configuredDnsServers) {
        dns.setServers(configuredDnsServers);
      }

      await connectWithSrvFallback(uri, isSrvUri && !configuredDnsServers);
      console.log('MongoDB connected');
      return mongoose.connection;
    } catch (error) {
      cachedConnectionPromise = null;
      const { errorType, safeErrorMessage } = formatSafeMongoError(error, uri);
      console.error(
        'MongoDB connection failed. Check MONGO_URI, Atlas network access, and database credentials.',
        errorType,
        safeErrorMessage,
      );
      throw new Error('MongoDB connection failed; check MONGO_URI and Atlas network access.');
    }
  })();

  return cachedConnectionPromise;
};
