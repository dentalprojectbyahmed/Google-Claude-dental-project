import { gapi } from 'gapi-script';

// ===================================
// CONFIGURATION
// ===================================

/**
 * Google OAuth Client ID
 * Get this from: https://console.cloud.google.com/apis/credentials
 * Replace with your actual Client ID
 */
const CLIENT_ID = 'PASTE_YOUR_CLIENT_ID_HERE.apps.googleusercontent.com';

/**
 * Required API Scopes
 * - spreadsheets: Read/write Google Sheets
 * - drive.file: Access files created by this app
 */
const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file';

/**
 * Discovery Docs for Google Sheets API v4
 */
const DISCOVERY_DOCS = ['https://sheets.googleapis.com/$discovery/rest?version=v4'];

/**
 * Authorized Email Whitelist
 * CRITICAL SECURITY: Only these emails can access the system
 */
const ALLOWED_EMAILS = [
  'ahmedakg@gmail.com',
  'meetmrnaveed@gmail.com',
];

// ===================================
// STATE MANAGEMENT
// ===================================

interface GoogleSheetsState {
  isInitialized: boolean;
  isSignedIn: boolean;
  currentUser: string | null;
  spreadsheetId: string | null;
}

const state: GoogleSheetsState = {
  isInitialized: false,
  isSignedIn: false,
  currentUser: null,
  spreadsheetId: null,
};

// ===================================
// CACHING SYSTEM (Stale-While-Revalidate)
// ===================================

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  isStale: boolean;
}

class SmartCache {
  private cache: Map<string, CacheEntry<any>> = new Map();
  private readonly FRESH_TIME = 30000; // 30 seconds fresh
  private readonly STALE_TIME = 300000; // 5 minutes stale (then refetch)

  set<T>(key: string, data: T): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      isStale: false,
    });
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const age = Date.now() - entry.timestamp;

    // Data is fresh
    if (age < this.FRESH_TIME) {
      return entry.data;
    }

    // Data is stale but usable
    if (age < this.STALE_TIME) {
      entry.isStale = true;
      return entry.data;
    }

    // Data is too old, remove from cache
    this.cache.delete(key);
    return null;
  }

  isStale(key: string): boolean {
    const entry = this.cache.get(key);
    return entry?.isStale || false;
  }

  invalidate(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

const cache = new SmartCache();

// ===================================
// INITIALIZATION
// ===================================

/**
 * Initialize the Google API Client
 * Must be called before any other operations
 */
export async function initClient(spreadsheetId: string): Promise<void> {
  try {
    if (state.isInitialized) {
      state.spreadsheetId = spreadsheetId;
      return;
    }

    await new Promise<void>((resolve, reject) => {
      gapi.load('client:auth2', async () => {
        try {
          await gapi.client.init({
            clientId: CLIENT_ID,
            discoveryDocs: DISCOVERY_DOCS,
            scope: SCOPES,
          });

          // Listen for sign-in state changes
          gapi.auth2.getAuthInstance().isSignedIn.listen(updateSigninStatus);

          // Handle initial sign-in state
          updateSigninStatus(gapi.auth2.getAuthInstance().isSignedIn.get());

          state.isInitialized = true;
          state.spreadsheetId = spreadsheetId;
          
          console.log('✅ Google Sheets API initialized');
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    });
  } catch (error) {
    console.error('❌ Failed to initialize Google API:', error);
    throw new Error('Failed to initialize Google Sheets connection. Please check your internet connection.');
  }
}

/**
 * Update sign-in status callback
 */
function updateSigninStatus(isSignedIn: boolean): void {
  state.isSignedIn = isSignedIn;
  
  if (isSignedIn) {
    const user = gapi.auth2.getAuthInstance().currentUser.get();
    const profile = user.getBasicProfile();
    state.currentUser = profile.getEmail();
  } else {
    state.currentUser = null;
    cache.clear();
  }
}

// ===================================
// AUTHENTICATION
// ===================================

/**
 * Sign in with Google OAuth
 * CRITICAL SECURITY: Validates email against whitelist
 */
export async function signIn(): Promise<void> {
  try {
    if (!state.isInitialized) {
      throw new Error('API not initialized. Call initClient() first.');
    }

    // Trigger Google Sign-In popup
    await gapi.auth2.getAuthInstance().signIn();

    // Get signed-in user
    const user = gapi.auth2.getAuthInstance().currentUser.get();
    const profile = user.getBasicProfile();
    const email = profile.getEmail();

    // SECURITY CHECK: Validate email against whitelist
    if (!ALLOWED_EMAILS.includes(email)) {
      console.error('🚫 Unauthorized access attempt:', email);
      
      // Immediately sign out unauthorized user
      await gapi.auth2.getAuthInstance().signOut();
      
      throw new Error(
        `Access Denied: Unauthorized Email\n\n` +
        `The email "${email}" is not authorized to access this system.\n\n` +
        `Contact Dr. Ahmed Abdullah Khan to request access.`
      );
    }

    state.currentUser = email;
    console.log('✅ Signed in as:', email);
  } catch (error: any) {
    console.error('❌ Sign-in failed:', error);
    
    if (error.message.includes('Access Denied')) {
      throw error; // Re-throw our custom error
    }
    
    throw new Error('Sign-in failed. Please try again.');
  }
}

/**
 * Sign out from Google
 */
export async function signOut(): Promise<void> {
  try {
    await gapi.auth2.getAuthInstance().signOut();
    state.currentUser = null;
    state.isSignedIn = false;
    cache.clear();
    console.log('✅ Signed out successfully');
  } catch (error) {
    console.error('❌ Sign-out failed:', error);
    throw new Error('Sign-out failed. Please try again.');
  }
}

/**
 * Check if user is currently signed in
 */
export function isSignedIn(): boolean {
  return state.isSignedIn;
}

/**
 * Get current user email
 */
export function getCurrentUser(): string | null {
  return state.currentUser;
}

// ===================================
// ERROR HANDLING
// ===================================

/**
 * Check if device is online
 */
function isOnline(): boolean {
  return navigator.onLine;
}

/**
 * Validate API prerequisites
 */
function validateApiCall(): void {
  if (!isOnline()) {
    throw new Error('OFFLINE: Cannot save to Cloud. Please check your internet connection.');
  }

  if (!state.isInitialized) {
    throw new Error('API not initialized. Please refresh the page.');
  }

  if (!state.isSignedIn) {
    throw new Error('Not signed in. Please sign in to continue.');
  }

  if (!state.spreadsheetId) {
    throw new Error('No spreadsheet ID configured. Please enter your Clinic ID.');
  }
}

// ===================================
// CRUD OPERATIONS
// ===================================

/**
 * Fetch all rows from a sheet tab
 * Includes smart caching with stale-while-revalidate
 * 
 * @param tabName - Name of the sheet tab (e.g., 'Patients', 'Appointments')
 * @returns Array of row objects with headers as keys
 */
export async function fetchRows(tabName: string): Promise<Record<string, any>[]> {
  validateApiCall();

  const cacheKey = `${state.spreadsheetId}:${tabName}`;
  
  // Check cache first
  const cachedData = cache.get<Record<string, any>[]>(cacheKey);
  if (cachedData) {
    console.log(`📦 Cache hit for ${tabName}${cache.isStale(cacheKey) ? ' (stale, revalidating...)' : ''}`);
    
    // If stale, revalidate in background
    if (cache.isStale(cacheKey)) {
      fetchRowsFromAPI(tabName, cacheKey).catch(console.error);
    }
    
    return cachedData;
  }

  // Cache miss - fetch from API
  console.log(`🌐 Cache miss for ${tabName}, fetching from API...`);
  return await fetchRowsFromAPI(tabName, cacheKey);
}

/**
 * Internal function to fetch from API and update cache
 */
async function fetchRowsFromAPI(tabName: string, cacheKey: string): Promise<Record<string, any>[]> {
  try {
    const response = await gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: state.spreadsheetId!,
      range: `${tabName}!A:Z`, // Fetch all columns
    });

    const rows = response.result.values || [];

    if (rows.length === 0) {
      cache.set(cacheKey, []);
      return [];
    }

    // First row is headers
    const headers = rows[0];
    const data = rows.slice(1);

    // Convert rows to objects
    const objects = data.map((row: any[]) => {
      const obj: Record<string, any> = {};
      headers.forEach((header: string, index: number) => {
        obj[header] = row[index] || '';
      });
      return obj;
    });

    // Update cache
    cache.set(cacheKey, objects);
    console.log(`✅ Fetched ${objects.length} rows from ${tabName}`);

    return objects;
  } catch (error: any) {
    console.error(`❌ Failed to fetch ${tabName}:`, error);
    
    if (error.result?.error?.code === 404) {
      throw new Error(`Sheet tab "${tabName}" not found. Please check your spreadsheet configuration.`);
    }
    
    if (error.result?.error?.code === 403) {
      throw new Error(`Permission denied. Please ensure the spreadsheet is shared with your account.`);
    }
    
    throw new Error(`Failed to fetch data from ${tabName}. Please try again.`);
  }
}

/**
 * Add a new row to a sheet tab
 * Invalidates cache after successful write
 * 
 * @param tabName - Name of the sheet tab
 * @param rowData - Array of values to insert (must match header order)
 */
export async function addRow(tabName: string, rowData: string[]): Promise<void> {
  validateApiCall();

  try {
    await gapi.client.sheets.spreadsheets.values.append({
      spreadsheetId: state.spreadsheetId!,
      range: `${tabName}!A:A`, // Append to end
      valueInputOption: 'USER_ENTERED',
      resource: {
        values: [rowData],
      },
    });

    // Invalidate cache
    const cacheKey = `${state.spreadsheetId}:${tabName}`;
    cache.invalidate(cacheKey);

    console.log(`✅ Added row to ${tabName}`);
  } catch (error: any) {
    console.error(`❌ Failed to add row to ${tabName}:`, error);
    
    if (!isOnline()) {
      throw new Error('OFFLINE: Cannot save to Cloud. Changes are not saved.');
    }
    
    throw new Error(`Failed to save data to ${tabName}. Please try again.`);
  }
}

/**
 * Update an existing row in a sheet tab
 * Row index is 1-based (header is row 1, data starts at row 2)
 * Invalidates cache after successful write
 * 
 * @param tabName - Name of the sheet tab
 * @param rowIndex - Row number to update (2 = first data row)
 * @param rowData - Array of values to update (must match header order)
 */
export async function updateRow(tabName: string, rowIndex: number, rowData: string[]): Promise<void> {
  validateApiCall();

  try {
    const range = `${tabName}!A${rowIndex}:Z${rowIndex}`;
    
    await gapi.client.sheets.spreadsheets.values.update({
      spreadsheetId: state.spreadsheetId!,
      range,
      valueInputOption: 'USER_ENTERED',
      resource: {
        values: [rowData],
      },
    });

    // Invalidate cache
    const cacheKey = `${state.spreadsheetId}:${tabName}`;
    cache.invalidate(cacheKey);

    console.log(`✅ Updated row ${rowIndex} in ${tabName}`);
  } catch (error: any) {
    console.error(`❌ Failed to update row in ${tabName}:`, error);
    
    if (!isOnline()) {
      throw new Error('OFFLINE: Cannot save to Cloud. Changes are not saved.');
    }
    
    throw new Error(`Failed to update data in ${tabName}. Please try again.`);
  }
}

/**
 * Delete a row from a sheet tab
 * Row index is 1-based (header is row 1, data starts at row 2)
 * Invalidates cache after successful delete
 * 
 * @param tabName - Name of the sheet tab
 * @param rowIndex - Row number to delete (2 = first data row)
 */
export async function deleteRow(tabName: string, rowIndex: number): Promise<void> {
  validateApiCall();

  try {
    // Clear the row by setting all values to empty
    const range = `${tabName}!A${rowIndex}:Z${rowIndex}`;
    
    await gapi.client.sheets.spreadsheets.values.clear({
      spreadsheetId: state.spreadsheetId!,
      range,
    });

    // Invalidate cache
    const cacheKey = `${state.spreadsheetId}:${tabName}`;
    cache.invalidate(cacheKey);

    console.log(`✅ Deleted row ${rowIndex} from ${tabName}`);
  } catch (error: any) {
    console.error(`❌ Failed to delete row from ${tabName}:`, error);
    
    if (!isOnline()) {
      throw new Error('OFFLINE: Cannot save to Cloud. Changes are not saved.');
    }
    
    throw new Error(`Failed to delete data from ${tabName}. Please try again.`);
  }
}

// ===================================
// HELPER FUNCTIONS
// ===================================

/**
 * Find a row by ID field
 * Useful for update operations
 * 
 * @param tabName - Name of the sheet tab
 * @param id - ID to search for
 * @returns Row index (1-based) or null if not found
 */
export async function findRowById(tabName: string, id: string): Promise<number | null> {
  const rows = await fetchRows(tabName);
  
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
      return i + 2; // +2 because: +1 for array index, +1 for header row
    }
  }
  
  return null;
}

/**
 * Batch update multiple rows
 * More efficient than calling updateRow multiple times
 * 
 * @param tabName - Name of the sheet tab
 * @param updates - Array of {rowIndex, rowData} objects
 */
export async function batchUpdateRows(
  tabName: string,
  updates: Array<{ rowIndex: number; rowData: string[] }>
): Promise<void> {
  validateApiCall();

  try {
    const data = updates.map(({ rowIndex, rowData }) => ({
      range: `${tabName}!A${rowIndex}:Z${rowIndex}`,
      values: [rowData],
    }));

    await gapi.client.sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: state.spreadsheetId!,
      resource: {
        valueInputOption: 'USER_ENTERED',
        data,
      },
    });

    // Invalidate cache
    const cacheKey = `${state.spreadsheetId}:${tabName}`;
    cache.invalidate(cacheKey);

    console.log(`✅ Batch updated ${updates.length} rows in ${tabName}`);
  } catch (error: any) {
    console.error(`❌ Failed to batch update ${tabName}:`, error);
    
    if (!isOnline()) {
      throw new Error('OFFLINE: Cannot save to Cloud. Changes are not saved.');
    }
    
    throw new Error(`Failed to update data in ${tabName}. Please try again.`);
  }
}

/**
 * Get connection status
 * @returns Status string with emoji
 */
export function getConnectionStatus(): string {
  if (!isOnline()) {
    return '🔴 OFFLINE - No Internet Connection';
  }
  
  if (!state.isInitialized) {
    return '🟡 Not Initialized';
  }
  
  if (!state.isSignedIn) {
    return '🟡 Not Signed In';
  }
  
  return `🟢 Connected as ${state.currentUser}`;
}

/**
 * Clear all cached data
 * Useful for forcing a refresh
 */
export function clearCache(): void {
  cache.clear();
  console.log('🗑️ Cache cleared');
}

// ===================================
// EXPORT DEFAULT API
// ===================================

export default {
  initClient,
  signIn,
  signOut,
  isSignedIn,
  getCurrentUser,
  fetchRows,
  addRow,
  updateRow,
  deleteRow,
  findRowById,
  batchUpdateRows,
  getConnectionStatus,
  clearCache,
};
