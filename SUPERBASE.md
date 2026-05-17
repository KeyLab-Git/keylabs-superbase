# 🚀 Superbase (KeyLabs Supabase Wrapper)

A lightweight, type-safe wrapper for the Supabase JS client designed to eliminate repetitive boilerplate and provide proactive debugging hints.

## 📦 Installation

This library requires `@supabase/supabase-js` as a peer dependency.

```bash
npm install @supabase/supabase-js
# Then add @keylabs/superbase to your project
```

## 🛠️ Quick Start

```typescript
import { createSuperbase } from '@keylabs/superbase';

const db = createSuperbase(
  'https://your-project.supabase.co',
  'your-anon-key'
);

// Fetch data with a single line
const users = await db.get('profiles');
```

---

## 📖 Database API

### `get(table, selectQuery?, matchQuery?, options?)`
Fetches multiple rows with optional pagination and ordering.
```typescript
const users = await db.get('profiles', '*', { status: 'active' }, {
  limit: 10,
  offset: 0,
  order: { column: 'created_at', ascending: false }
});
```

### `getSingle(table, selectQuery?, matchQuery?)`
Fetches a single row. Uses `.maybeSingle()` internally.
```typescript
const user = await db.getSingle('profiles', '*', { id: '123' });
```

### `insert(table, payload)` / `update(table, payload, matchQuery)` / `upsert(table, payload)`
Clean methods for modifying data.
```typescript
await db.insert('profiles', { username: 'new' });
await db.update('profiles', { status: 'active' }, { id: '123' });
await db.upsert('settings', { user_id: '123', theme: 'dark' });
```

### `delete(table, matchQuery)`
```typescript
await db.delete('logs', { type: 'temp' });
```

### `rpc(fn, params?)`
Call a Postgres function.
```typescript
const result = await db.rpc('get_user_stats', { user_id: '123' });
```

---

## 🔐 Authentication

### Basic Auth
```typescript
await db.signUp({ email, password });
await db.signIn({ email, password });
await db.signOut();
const user = await db.getUser();
```

### Advanced Auth
```typescript
// OAuth (Google, GitHub, etc.)
await db.signInWithOAuth({ provider: 'github' });

// Magic Links / OTP
await db.signInWithOtp({ email: 'user@example.com' });

// Listen to auth changes
db.onAuthStateChange((event, session) => {
  console.log(event, session);
});
```

---

## 📦 Storage Shorthands

Upload and manage files with one-liners.

```typescript
// Upload a file
await db.upload('avatars', 'public/user1.png', fileBody);

// Get public URL
const url = db.getPublicUrl('avatars', 'public/user1.png');

// Delete files
await db.removeFiles('avatars', ['public/old.png']);
```

---

## ⚡ Realtime Subscriptions

Listen to database changes without the channel boilerplate.

```typescript
const channel = db.subscribe('messages', 'INSERT', (payload) => {
  console.log('New message:', payload.new);
});

// To stop listening:
channel.unsubscribe();
```

---

### `raw`
The original Supabase client. Use this for complex queries (joins, filters, etc.).
```typescript
db.raw.from('table').select('...').filter(...)
```

---

## 💎 Pro Features

### 1. Advanced Type Safety
Pass your generated Supabase types for full IntelliSense.
```typescript
import { Database } from './types/supabase';
const db = createSuperbase<Database>(URL, KEY);
```

### 2. Smart Diagnostics
Superbase logs warnings for common "silent" mistakes:
- **RLS Policy Warnings**: If your query returns 403, it warns you about missing policies.
- **Missing Table Warnings**: Warns if the table name is misspelled.

---
