// Mock Supabase Client for Eco-Pulse Prototype
// Simulates the Supabase JS client API using LocalStorage

if (!localStorage.getItem('eco_pulse_final_reset')) {
  localStorage.removeItem('eco_pulse_users');
  localStorage.removeItem('eco_pulse_leaderboard');
  localStorage.removeItem('eco_pulse_rewards');
  localStorage.removeItem('eco_pulse_activities');
  localStorage.removeItem('eco_pulse_session');
  localStorage.setItem('eco_pulse_final_reset', 'true');
}

const initializeStorage = () => {
  if (!localStorage.getItem('eco_pulse_users')) {
    localStorage.setItem('eco_pulse_users', JSON.stringify([
      { id: '1', email: 'eco@warrior.com', password: 'password', points: 1250, name: 'Eco Warrior' }
    ]));
  }
  if (!localStorage.getItem('eco_pulse_leaderboard')) {
    localStorage.setItem('eco_pulse_leaderboard', JSON.stringify([
      { id: '1', name: 'Eco Warrior', points: 1250, rank: 1, avatar: '🌿' },
      { id: '2', name: 'Green Goblin', points: 980, rank: 2, avatar: '🍃' },
      { id: '3', name: 'Captain Planet', points: 840, rank: 3, avatar: '🌍' },
      { id: '4', name: 'Recycle Rex', points: 620, rank: 4, avatar: '♻️' },
      { id: '5', name: 'Solar Sally', points: 410, rank: 5, avatar: '☀️' }
    ]));
  }
  if (!localStorage.getItem('eco_pulse_rewards')) {
    localStorage.setItem('eco_pulse_rewards', JSON.stringify([
      { id: 'r1', name: 'Tree Planter Badge', cost: 500, type: 'badge', icon: '🌲', unlockedBy: ['1'] },
      { id: 'r2', name: 'Ocean Savior Title', cost: 1000, type: 'title', icon: '🌊', unlockedBy: [] },
      { id: 'r3', name: 'Solar Powered Profile', cost: 2500, type: 'theme', icon: '⚡', unlockedBy: [] },
      { id: 'r4', name: 'Zero Waste Avatar Frame', cost: 5000, type: 'frame', icon: '🖼️', unlockedBy: [] },
    ]));
  }
  if (!localStorage.getItem('eco_pulse_activities')) {
    localStorage.setItem('eco_pulse_activities', JSON.stringify([
      { id: 'a1', userId: '1', type: 'Recycling', points: 50, date: new Date(Date.now() - 86400000).toISOString() },
      { id: 'a2', userId: '1', type: 'Composting', points: 30, date: new Date(Date.now() - 172800000).toISOString() },
      { id: 'a3', userId: '1', type: 'Public Transit', points: 20, date: new Date().toISOString() }
    ]));
  }
};

initializeStorage();

const getTable = (tableName) => JSON.parse(localStorage.getItem(`eco_pulse_${tableName}`) || '[]');
const setTable = (tableName, data) => localStorage.setItem(`eco_pulse_${tableName}`, JSON.stringify(data));

class QueryBuilder {
  constructor(tableName) {
    this.tableName = tableName;
    this.data = getTable(tableName);
    this.filters = [];
    this.orders = [];
  }

  select(columns = '*') {
    return this; // In a mock, we just return the builder and evaluate later
  }

  eq(column, value) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  order(column, { ascending = true } = {}) {
    this.orders.push({ column, ascending });
    return this;
  }

  async insert(record) {
    const newRecord = { ...record, id: Math.random().toString(36).substr(2, 9), createdAt: new Date().toISOString() };
    this.data.push(newRecord);
    setTable(this.tableName, this.data);
    return { data: [newRecord], error: null };
  }

  async update(updates) {
    // Basic mock update: applies updates to all rows that match filters
    let updatedRows = [];
    this.data = this.data.map(row => {
      let matches = this.filters.every(filter => filter(row));
      if (matches) {
         const updated = { ...row, ...updates };
         updatedRows.push(updated);
         return updated;
      }
      return row;
    });
    setTable(this.tableName, this.data);
    return { data: updatedRows, error: null };
  }

  // To simulate the promise resolution of a query
  then(resolve) {
    let result = [...this.data];
    this.filters.forEach(filter => {
      result = result.filter(filter);
    });
    this.orders.forEach(({ column, ascending }) => {
      result.sort((a, b) => {
        if (a[column] < b[column]) return ascending ? -1 : 1;
        if (a[column] > b[column]) return ascending ? 1 : -1;
        return 0;
      });
    });
    resolve({ data: result, error: null });
  }
}

window.supabase = {
  from: (tableName) => new QueryBuilder(tableName),
  auth: {
    signInWithPassword: async ({ email, password }) => {
      const users = getTable('users');
      const user = users.find(u => u.email === email && u.password === password);
      if (user) {
        localStorage.setItem('eco_pulse_session', JSON.stringify({ user }));
        return { data: { user, session: { access_token: 'mock_token' } }, error: null };
      }
      return { data: null, error: { message: 'Invalid credentials' } };
    },
    signOut: async () => {
      localStorage.removeItem('eco_pulse_session');
      return { error: null };
    },
    getSession: async () => {
      const session = JSON.parse(localStorage.getItem('eco_pulse_session'));
      return { data: { session: session ? { user: session.user } : null }, error: null };
    },
    onAuthStateChange: (callback) => {
      const session = JSON.parse(localStorage.getItem('eco_pulse_session'));
      // setTimeout to simulate async init
      setTimeout(() => callback(session ? 'SIGNED_IN' : 'SIGNED_OUT', session), 0);
      return { data: { subscription: { unsubscribe: () => {} } } };
    }
  }
};
