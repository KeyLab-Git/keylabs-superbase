import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type GenericDatabase = {
  [key: string]: {
    Tables: {
      [key: string]: {
        Row: any;
        Insert: any;
        Update: any;
      };
    };
  };
};

export class SuperbaseClientWrapper<TDatabase extends GenericDatabase = any> {
  public raw: SupabaseClient<TDatabase>;

  constructor(supabaseUrl: string, supabaseKey: string, options?: any) {
    this.raw = createClient<TDatabase>(supabaseUrl, supabaseKey, options);
  }

  /**
   * Internal diagnostic helper to warn about common issues.
   */
  private async checkDiagnostics(table: string, result: { data: any; error: any }) {
    if (result.error) {
      // Common RLS error detection
      if (result.error.code === '42501') {
        console.warn(
          `[Superbase Warning]: Permission denied for table "${table}". This usually means Row Level Security (RLS) is enabled but no policies allow this action.`
        );
      }
      // Common missing table detection
      if (result.error.code === 'PGRST116' || result.error.code === '42P01') {
        console.warn(
          `[Superbase Warning]: Table "${table}" not found. Double check your spelling or database schema.`
        );
      }
    } else if (Array.isArray(result.data) && result.data.length === 0) {
      // Potential RLS silence (returns empty array instead of error)
      // We can't be 100% sure it's RLS, but it's a common "gotcha"
    }
  }

  /**
   * Shorthand for fetching data.
   */
  async get<
    TTable extends keyof TDatabase['public']['Tables'],
    TResult = TDatabase['public']['Tables'][TTable]['Row']
  >(
    table: TTable & string,
    selectQuery: string = '*',
    matchQuery?: Record<string, any>,
    options?: {
      limit?: number;
      offset?: number;
      order?: { column: string; ascending?: boolean };
    }
  ): Promise<TResult[]> {
    let query = this.raw.from(table).select(selectQuery);

    if (matchQuery) {
      query = query.match(matchQuery);
    }

    if (options?.limit) query = query.limit(options.limit);
    if (options?.offset) query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
    if (options?.order) query = query.order(options.order.column, { ascending: options.order.ascending ?? true });

    const result = await query;
    await this.checkDiagnostics(table, result);

    if (result.error) throw result.error;
    return result.data as TResult[];
  }

  /**
   * Insert or update a row.
   */
  async upsert<
    TTable extends keyof TDatabase['public']['Tables'],
    TPayload = TDatabase['public']['Tables'][TTable]['Insert'],
    TResult = TDatabase['public']['Tables'][TTable]['Row']
  >(table: TTable & string, payload: TPayload | TPayload[]): Promise<TResult[]> {
    const result = await this.raw.from(table).upsert(payload as any).select();
    await this.checkDiagnostics(table, result);
    if (result.error) throw result.error;
    return result.data as TResult[];
  }

  /**
   * Call a Postgres function (RPC).
   */
  async rpc<T = any>(fn: string, params?: any): Promise<T> {
    const { data, error } = await this.raw.rpc(fn as any, params);
    if (error) throw error;
    return data as T;
  }

  /**
   * Shorthand to grab a single row.
   */
  async getSingle<
    TTable extends keyof TDatabase['public']['Tables'],
    TResult = TDatabase['public']['Tables'][TTable]['Row']
  >(
    table: TTable & string,
    selectQuery: string = '*',
    matchQuery: Record<string, any> = {}
  ): Promise<TResult | null> {
    const result = await this.raw
      .from(table)
      .select(selectQuery)
      .match(matchQuery)
      .maybeSingle();

    await this.checkDiagnostics(table, result);
    
    if (result.error) throw result.error;
    return result.data as TResult | null;
  }

  /**
   * Fast insert method
   */
  async insert<
    TTable extends keyof TDatabase['public']['Tables'],
    TPayload = TDatabase['public']['Tables'][TTable]['Insert'],
    TResult = TDatabase['public']['Tables'][TTable]['Row']
  >(table: TTable & string, payload: TPayload | TPayload[]): Promise<TResult[]> {
    const result = await this.raw.from(table).insert(payload as any).select();
    
    await this.checkDiagnostics(table, result);
    
    if (result.error) throw result.error;
    return result.data as TResult[];
  }

  /**
   * Fast update method
   */
  async update<
    TTable extends keyof TDatabase['public']['Tables'],
    TPayload = TDatabase['public']['Tables'][TTable]['Update'],
    TResult = TDatabase['public']['Tables'][TTable]['Row']
  >(table: TTable & string, payload: TPayload, matchQuery: Record<string, any>): Promise<TResult[]> {
    const result = await this.raw.from(table).update(payload as any).match(matchQuery).select();
    
    await this.checkDiagnostics(table, result);
    
    if (result.error) throw result.error;
    return result.data as TResult[];
  }

  /**
   * Fast delete method
   */
  async delete<
    TTable extends keyof TDatabase['public']['Tables'],
    TResult = TDatabase['public']['Tables'][TTable]['Row']
  >(table: TTable & string, matchQuery: Record<string, any>): Promise<TResult[]> {
    const result = await this.raw.from(table).delete().match(matchQuery).select();
    
    await this.checkDiagnostics(table, result);
    
    if (result.error) throw result.error;
    return result.data as TResult[];
  }

  /**
   * --- AUTHENTICATION METHODS ---
   */

  /**
   * Sign up a new user.
   */
  async signUp(credentials: Parameters<SupabaseClient['auth']['signUp']>[0]) {
    const result = await this.raw.auth.signUp(credentials);
    if (result.error) throw result.error;
    return result.data;
  }

  /**
   * Sign in an existing user.
   */
  async signIn(credentials: Parameters<SupabaseClient['auth']['signInWithPassword']>[0]) {
    const result = await this.raw.auth.signInWithPassword(credentials);
    if (result.error) throw result.error;
    return result.data;
  }

  /**
   * Sign out the current user.
   */
  async signOut() {
    const { error } = await this.raw.auth.signOut();
    if (error) throw error;
  }

  /**
   * Get the current session.
   */
  async getSession() {
    const { data, error } = await this.raw.auth.getSession();
    if (error) throw error;
    return data.session;
  }

  /**
   * Get the current user details.
   */
  async getUser(jwt?: string) {
    const { data, error } = await this.raw.auth.getUser(jwt);
    if (error) throw error;
    return data.user;
  }

  /**
   * Send a password reset email.
   */
  async resetPassword(email: string, redirectTo?: string) {
    const { error } = await this.raw.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  }

  /**
   * Sign in with an OAuth provider (e.g., github, google).
   */
  async signInWithOAuth(credentials: Parameters<SupabaseClient['auth']['signInWithOAuth']>[0]) {
    const result = await this.raw.auth.signInWithOAuth(credentials);
    if (result.error) throw result.error;
    return result.data;
  }

  /**
   * Sign in with a One-Time Password (Magic Link / SMS).
   */
  async signInWithOtp(credentials: Parameters<SupabaseClient['auth']['signInWithOtp']>[0]) {
    const result = await this.raw.auth.signInWithOtp(credentials);
    if (result.error) throw result.error;
    return result.data;
  }

  /**
   * Listen to auth state changes.
   */
  onAuthStateChange(callback: Parameters<SupabaseClient['auth']['onAuthStateChange']>[0]) {
    return this.raw.auth.onAuthStateChange(callback);
  }

  /**
   * --- STORAGE METHODS ---
   */

  /**
   * Upload a file to a bucket.
   */
  async upload(bucket: string, path: string, file: any, options?: any) {
    const { data, error } = await this.raw.storage.from(bucket).upload(path, file, options);
    if (error) throw error;
    return data;
  }

  /**
   * Get the public URL for a file.
   */
  getPublicUrl(bucket: string, path: string) {
    const { data } = this.raw.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  /**
   * Remove files from a bucket.
   */
  async removeFiles(bucket: string, paths: string[]) {
    const { data, error } = await this.raw.storage.from(bucket).remove(paths);
    if (error) throw error;
    return data;
  }

  /**
   * --- REALTIME METHODS ---
   */

  /**
   * Subscribe to Postgres changes for a table.
   */
  subscribe(
    table: string,
    event: 'INSERT' | 'UPDATE' | 'DELETE' | '*',
    callback: (payload: any) => void,
    schema: string = 'public'
  ) {
    const channel = this.raw
      .channel(`superbase-${table}-${event}`)
      .on(
        'postgres_changes',
        { event, schema, table },
        (payload) => callback(payload)
      )
      .subscribe();

    return channel;
  }
}

/**
 * Main initialization helper
 */
export function createSuperbase<TDatabase extends GenericDatabase = any>(
  supabaseUrl: string,
  supabaseKey: string,
  options?: any
) {
  return new SuperbaseClientWrapper<TDatabase>(supabaseUrl, supabaseKey, options);
}