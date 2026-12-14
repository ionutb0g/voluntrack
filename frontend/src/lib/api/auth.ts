import { invitations, removed } from "./mock/invitations.ts";
// Browser-only mock. Replace these operations with Django session requests.
export type Account = {
    id: string;
    name: string;
    email: string;
} & (
    | { accountType: "volunteer"; coordinatorOrganizations: { id: string; name: string }[] }
    | { accountType: "organisation"; organisationId: string }
);

const green = { id: "green-streets", name: "Green Streets" };
const demoAccounts: Account[] = [
    {
        id: "volunteer",
        name: "Alex Popa",
        email: "alex@example.test",
        accountType: "volunteer",
        coordinatorOrganizations: [],
    },
    {
        id: "ioana",
        name: "Ioana Dumitru",
        email: "ioana@example.test",
        accountType: "volunteer",
        coordinatorOrganizations: [green],
    },
    {
        id: "mihai",
        name: "Mihai Ionescu",
        email: "mihai@example.test",
        accountType: "volunteer",
        coordinatorOrganizations: [green],
    },
    {
        id: green.id,
        name: green.name,
        email: "office@example.test",
        accountType: "organisation",
        organisationId: green.id,
    },
];

const sessionKey = "voluntrack.mock.session";
const accountKey = (email: string) => "voluntrack.mock.account." + email;
const normalize = (email: string) => email.trim().toLowerCase();
type RecordData = { account: Account; salt: string; verifier: string };

function lookup(email: string): RecordData | null {
    const value = localStorage.getItem(accountKey(email));
    return value ? JSON.parse(value) : null;
}

async function derive(password: string, salt: string) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
        "deriveBits",
    ]);
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: encoder.encode(salt), iterations: 600000, hash: "SHA-256" },
        key,
        256,
    );
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

function start(account: Account) {
    sessionStorage.setItem(sessionKey, account.email);
    return currentAccount()!;
}

export function currentAccount(): Account | null {
    if (typeof sessionStorage === "undefined") return null;
    const email = sessionStorage.getItem(sessionKey);
    if (!email) return null;
    return accountByEmail(email);
}

export function accountByEmail(email: string): Account | null {
    email = normalize(email);
    const account = demoAccounts.find((a) => a.email === email) ?? lookup(email)?.account ?? null;
    if (account?.accountType !== "volunteer") return account;
    const accepted = invitations().filter((i) => i.accepted && i.volunteer.id === account.id);
    return {
        ...account,
        coordinatorOrganizations: [
            ...account.coordinatorOrganizations.filter((org) => !removed(org.id, account.id)),
            ...accepted.map((i) => i.organisation),
        ],
    };
}

export function logout() {
    sessionStorage.removeItem(sessionKey);
}

export class AuthError extends Error {}

export async function register(name: string, email: string, password: string) {
    email = normalize(email);
    name = name.trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        throw new AuthError("Verifică numele și adresa de e-mail.");
    if (password.length < 8) throw new AuthError("Parola trebuie să aibă cel puțin 8 caractere.");
    const salt = crypto.randomUUID();
    const verifier = await derive(password, salt);
    if (demoAccounts.some((a) => a.email === email) || lookup(email))
        throw new AuthError("Există deja un cont cu această adresă de e-mail.");
    const account: Account = {
        id: crypto.randomUUID(),
        name,
        email,
        accountType: "volunteer",
        coordinatorOrganizations: [],
    };
    localStorage.setItem(accountKey(email), JSON.stringify({ account, salt, verifier }));
    return start(account);
}

export async function login(email: string, password: string) {
    email = normalize(email);
    const demo = demoAccounts.find((a) => a.email === email);
    if (demo && password === "voluntrack") return start(demo);
    const saved = lookup(email);
    if (saved && saved.verifier === (await derive(password, saved.salt)))
        return start(saved.account);
    throw new AuthError("Adresa de e-mail sau parola este incorectă.");
}

export function home(account: Account) {
    return account.accountType === "organisation" ? "/org" : "/";
}
