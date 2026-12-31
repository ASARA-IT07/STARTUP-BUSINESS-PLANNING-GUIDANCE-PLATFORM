import { accountKey, clearSession, getSession, setSession } from "./session";
import { applySavedTheme } from "./theme";
import { saveUser, type User } from "./user";

const ACCOUNTS_KEY = "asara-accounts";
const DATA_KEYS = ["asara-user", "asara-onboarding", "asara-theme", "asara-dashboard"];

type StoredAccount = { salt: string; passwordHash: string };

export const DEMO_ACCOUNT = {
  email: "kasun@gmail.com",
  password: "asara1234",
  user: { fullName: "Kasun Perera", businessName: "Willow & Co.", email: "kasun@gmail.com", region: "Sri Lanka" },
};

const normalise = (email: string) => email.trim().toLowerCase();

function loadAccounts(): Record<string, StoredAccount> {
  try {
    return JSON.parse(window.localStorage.getItem(ACCOUNTS_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveAccounts(accounts: Record<string, StoredAccount>) {
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
  }
}

async function hashPassword(salt: string, password: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${password}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function newStoredAccount(password: string): Promise<StoredAccount> {
  const salt = crypto.randomUUID();
  return { salt, passwordHash: await hashPassword(salt, password) };
}

export function emailTaken(emailInput: string): boolean {
  const email = normalise(emailInput);
  return email === DEMO_ACCOUNT.email || Boolean(loadAccounts()[email]);
}

export async function createAccount(emailInput: string, password: string, user: User): Promise<boolean> {
  const email = normalise(emailInput);
  if (emailTaken(email)) return false;
  const accounts = loadAccounts();
  accounts[email] = await newStoredAccount(password);
  saveAccounts(accounts);
  setSession(email);
  saveUser({ ...user, email });
  applySavedTheme();
  return true;
}

export async function signIn(emailInput: string, password: string): Promise<boolean> {
  const email = normalise(emailInput);
  const accounts = loadAccounts();

  // The demo account is set up the first time someone uses it.
  if (email === DEMO_ACCOUNT.email && !accounts[email]) {
    if (password !== DEMO_ACCOUNT.password) return false;
    accounts[email] = await newStoredAccount(password);
    saveAccounts(accounts);
    setSession(email);
    saveUser(DEMO_ACCOUNT.user);
    applySavedTheme();
    return true;
  }

  const account = accounts[email];
  if (!account || account.passwordHash !== (await hashPassword(account.salt, password))) return false;
  setSession(email);
  applySavedTheme();
  return true;
}

export function signOut() {
  clearSession();
  applySavedTheme();
}

export function deleteAccount() {
  const email = getSession();
  if (!email) return;
  const accounts = loadAccounts();
  delete accounts[email];
  saveAccounts(accounts);
  for (const base of DATA_KEYS) {
    const key = accountKey(base, email);
    if (key) window.localStorage.removeItem(key);
  }
  clearSession();
  applySavedTheme();
}

export function changeEmail(newEmailInput: string): boolean {
  const oldEmail = getSession();
  const newEmail = normalise(newEmailInput);
  if (!oldEmail || newEmail === oldEmail) return true;
  if (emailTaken(newEmail)) return false;

  const accounts = loadAccounts();
  if (accounts[oldEmail]) accounts[newEmail] = accounts[oldEmail];
  delete accounts[oldEmail];
  saveAccounts(accounts);

  for (const base of DATA_KEYS) {
    const from = accountKey(base, oldEmail);
    const to = accountKey(base, newEmail);
    if (!from || !to) continue;
    const value = window.localStorage.getItem(from);
    if (value !== null) window.localStorage.setItem(to, value);
    window.localStorage.removeItem(from);
  }
  setSession(newEmail);
  return true;
}
