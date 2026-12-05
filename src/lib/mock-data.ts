// Deterministic mock data for the marketplace UI. No randomness at module scope.
export const BTC_USD = 67412.55;
export const XMR_USD = 162.38;
export const ONION = "mkt7q3xzv2lph4dwn6yrbteugsk5fjcoa2iqm9vxw3hzrlpe7nd4yfqd.onion";

export type Category = { slug: string; name: string; count: number; subs: { slug: string; name: string; count: number }[] };
export const categories: Category[] = [
  { slug: "digital-goods", name: "Digital Goods", count: 1284, subs: [
    { slug: "ebooks", name: "E-Books", count: 412 }, { slug: "templates", name: "Templates", count: 389 }, { slug: "media", name: "Media Packs", count: 483 } ] },
  { slug: "software", name: "Software", count: 932, subs: [
    { slug: "utilities", name: "Utilities", count: 341 }, { slug: "scripts", name: "Scripts & Bots", count: 288 }, { slug: "licenses", name: "Licenses", count: 303 } ] },
  { slug: "guides", name: "Guides & Tutorials", count: 2107, subs: [
    { slug: "privacy", name: "Privacy & OPSEC", count: 744 }, { slug: "programming", name: "Programming", count: 612 }, { slug: "misc-guides", name: "Miscellaneous", count: 751 } ] },
  { slug: "services", name: "Services", count: 618, subs: [
    { slug: "design", name: "Design", count: 201 }, { slug: "writing", name: "Writing & Translation", count: 233 }, { slug: "dev", name: "Development", count: 184 } ] },
  { slug: "accounts", name: "Accounts", count: 455, subs: [
    { slug: "streaming", name: "Streaming", count: 198 }, { slug: "vpn", name: "VPN", count: 141 }, { slug: "cloud", name: "Cloud Storage", count: 116 } ] },
  { slug: "other", name: "Other", count: 327, subs: [
    { slug: "collectibles", name: "Collectibles", count: 122 }, { slug: "custom", name: "Custom Orders", count: 205 } ] },
];
export const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

export type Vendor = { name: string; level: number; rating: number; sales: number; trust: number; joined: string; lastSeen: string; online: boolean; shipsFrom: string; desc: string; pgp: string };
const pgpBlock = (seed: string) => `-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nmQINBF${seed}Q3wBEADK7v2Hc9pXzTq1L0oVhN3mR8kYw4ZsJx2aBcD+eFgHiJkLmNo\npQrStUvWxYz0123456789AbCdEfGhIjKlMnOpQrStUvWxYz+/aBcDeFgHiJkLm\nNoPqRsTuVwXyZ9876543210ZyXwVuTsRqPoNmLkJiHgFeDcBa+/zYxWvUtSrQp\nOnMlKjIhGfEdCbA${seed}kjH2s9Lq0vXpTz==\n=${seed.slice(0, 4)}\n-----END PGP PUBLIC KEY BLOCK-----`;
const vRaw: [string, number, number, number, number, string, string, boolean, string][] = [
  ["greywolf_supply", 5, 99.2, 4812, 97, "2021-03-14", "2 min ago", true, "Worldwide"],
  ["NorthByte", 4, 98.7, 2290, 93, "2021-11-02", "14 min ago", true, "EU"],
  ["quietmerchant", 4, 97.9, 1876, 91, "2022-01-19", "1 hour ago", true, "US"],
  ["d3ltaR", 3, 96.4, 903, 86, "2022-07-07", "3 hours ago", false, "Worldwide"],
  ["oakandash", 3, 98.1, 1104, 89, "2022-04-28", "22 min ago", true, "UK"],
  ["papertrail", 2, 94.6, 341, 78, "2023-02-11", "1 day ago", false, "EU"],
  ["m0nolith", 5, 99.6, 6320, 98, "2020-09-30", "online", true, "Worldwide"],
  ["fernlake", 2, 92.3, 188, 71, "2023-08-05", "5 hours ago", false, "CA"],
  ["coldstorage", 3, 97.0, 760, 84, "2022-10-17", "40 min ago", true, "US"],
  ["sable_and_co", 1, 89.5, 47, 60, "2024-05-22", "2 days ago", false, "AU"],
];
export const vendors: Vendor[] = vRaw.map(([name, level, rating, sales, trust, joined, lastSeen, online, shipsFrom], i) => ({
  name, level, rating, sales, trust, joined, lastSeen, online, shipsFrom,
  desc: `Established vendor operating since ${joined.slice(0, 4)}. All orders processed within 24h on weekdays. Read my terms before ordering. Communication via PGP preferred. No refunds after finalize. Disputes handled fairly, contact me first before opening one.`,
  pgp: pgpBlock(`${(i + 3) * 7919}`.padEnd(6, "X")),
}));
export const getVendor = (n: string) => vendors.find((v) => v.name === n);

export type ListingVendorProfile = { level: number; rating: number; sales: number; joined: string; online: boolean; lastSeen: string; desc: string; pgp: string; shipsFrom: string };
export type Listing = {
  id: string; title: string; cat: string; sub: string; vendor: string; price: number; stock: number; sold: number;
  from: string; to: string; escrow: boolean; fe: boolean; posted: string; rating: number; desc: string;
  images?: { url: string; sort_order: number; is_primary: number }[];
  refundPolicy?: string; digitalDelivery?: string; vendorProfile?: ListingVendorProfile;
};
const titles: [string, string, string][] = [
  ["Complete Privacy Handbook 2026 Edition (PDF, 340 pages)", "guides", "privacy"],
  ["Python Automation Scripts Bundle v4", "software", "scripts"],
  ["Premium Website Template Pack (25 themes)", "digital-goods", "templates"],
  ["Logo Design - 3 concepts, unlimited revisions", "services", "design"],
  ["Streaming Account - 12 months, full warranty", "accounts", "streaming"],
  ["Linux Hardening Guide for Beginners", "guides", "privacy"],
  ["Stock Photo Pack - 1,200 HQ Images", "digital-goods", "media"],
  ["File Encryption Utility - Lifetime License", "software", "utilities"],
  ["VPN Subscription - 1 Year, 5 Devices", "accounts", "vpn"],
  ["Article Writing - 1,000 words, any topic", "services", "writing"],
  ["Rust Programming from Zero (Video Course)", "guides", "programming"],
  ["Office Suite License Key (Retail)", "software", "licenses"],
  ["Cloud Storage 2TB - 6 months", "accounts", "cloud"],
  ["Vintage Postcard Collection Scans (300)", "other", "collectibles"],
  ["Custom Order - Contact Before Buying", "other", "custom"],
  ["Fiction E-Book Bundle (50 titles, EPUB)", "digital-goods", "ebooks"],
  ["Telegram Bot Framework + Docs", "software", "scripts"],
  ["Secure Email Setup Walkthrough", "guides", "privacy"],
  ["Landing Page Development (HTML/CSS)", "services", "dev"],
  ["Music Loop Pack - 800 royalty-free loops", "digital-goods", "media"],
  ["Password Manager Migration Guide", "guides", "misc-guides"],
  ["Disk Cleanup & Backup Tool Pro", "software", "utilities"],
  ["Document Translation EN/DE/FR (per page)", "services", "writing"],
  ["Resume Template Pack (40 designs)", "digital-goods", "templates"],
  ["Web Scraping Masterclass (PDF + code)", "guides", "programming"],
  ["Streaming Account - 3 months", "accounts", "streaming"],
  ["Icon Set - 4,000 SVG icons", "digital-goods", "media"],
  ["Personal Finance Spreadsheet Toolkit", "other", "custom"],
  ["Browser Fingerprinting Explained", "guides", "privacy"],
  ["Antivirus License - 2 Years", "software", "licenses"],
  ["Banner & Social Graphics Design (set of 5)", "services", "design"],
  ["Self-Hosting Guide: Home Server Setup", "guides", "misc-guides"],
  ["VPN Subscription - 6 Months", "accounts", "vpn"],
  ["Cookbook E-Book Collection (120 recipes)", "digital-goods", "ebooks"],
  ["Shell Scripting Cheat Sheets + Examples", "guides", "programming"],
  ["Mobile App UI Kit (Figma)", "digital-goods", "templates"],
  ["Code Review & Bug Fix (per hour)", "services", "dev"],
  ["Rare Coin Catalogue Scans", "other", "collectibles"],
  ["Cloud Storage 500GB - 12 months", "accounts", "cloud"],
  ["Network Monitor Utility - Lifetime", "software", "utilities"],
];
const dests = ["Worldwide", "EU", "US", "Worldwide", "UK, EU", "Worldwide"];
export const listings: Listing[] = titles.map(([title, cat, sub], i) => {
  const v = vendors[(i * 7) % vendors.length]!;
  const price = Math.round((((i * 37) % 90) + 4.99 + (i % 3) * 12.5) * 100) / 100;
  const day = 28 - (i % 27);
  return {
    id: `L${(10423 + i * 131).toString()}`, title, cat, sub, vendor: v.name, price,
    stock: i % 9 === 4 ? 0 : 5 + ((i * 13) % 240), sold: 12 + ((i * 97) % 1900),
    from: v.shipsFrom, to: dests[i % dests.length]!, escrow: i % 4 !== 3, fe: i % 4 === 3 || v.level >= 5,
    posted: `2026-11-${String(day).padStart(2, "0")}`, rating: Math.min(100, Math.round((v.rating - (i % 4) * 0.4) * 10) / 10),
    desc: `${title}.\n\nDelivered digitally through the order page after payment is confirmed (usually within 1-6 hours). Instructions are included with every order. Please read the vendor terms and shipping policy before placing your order.\n\nIf anything is unclear, send a message before buying. Orders auto-finalize after 7 days if no dispute is opened.`,
  };
});
export const getListing = (id: string) => listings.find((l) => l.id === id);

export const usdToBtc = (u: number) => (u / BTC_USD).toFixed(6);
export const usdToXmr = (u: number) => (u / XMR_USD).toFixed(4);

const comments = ["Fast delivery, exactly as described. Thanks.", "Good vendor, will order again.", "Took a bit longer than expected but vendor communicated well.", "A+ stealth and quality.", "Item works. 5/5", "Second order, consistent as always.", "Had a small issue, vendor resolved it quickly.", "Decent, nothing special.", "Instructions were clear. Recommended.", "Slow responses but product is fine."];
const masks = ["u***r", "k***9", "a***x", "m***t", "z***e", "p***2", "r***n", "j***o", "b***7", "t***s"];
export type Review = { date: string; rating: number; comment: string; buyer: string; item: string };
export const reviewsFor = (rawSeed: number, n = 8): Review[] => {
  const seed = Number.isFinite(rawSeed) ? Math.abs(Math.trunc(rawSeed)) : 0;
  return Array.from({ length: n }, (_, k) => {
    const j = (seed * 3 + k * 7) % 10;
    return { date: `2026-${String(11 - (k % 3)).padStart(2, "0")}-${String(27 - k * 3 > 0 ? 27 - k * 3 : 2).padStart(2, "0")} ${String(8 + k).padStart(2, "0")}:${String((k * 17) % 60).padStart(2, "0")}`, rating: j === 9 ? 3 : j === 7 ? 4 : 5, comment: comments[j]!, buyer: masks[(seed + k) % 10]!, item: listings[(seed + k * 5) % listings.length]!.title };
  });
};

export type OrderStatus = "Awaiting Payment" | "In Escrow" | "Shipped" | "Finalized" | "Disputed" | "Cancelled";
export type Order = { id: string; vendor: string; listingId: string; item: string; qty: number; usd: number; status: OrderStatus; date: string; coin: "BTC" | "XMR" };
const statuses: OrderStatus[] = ["Shipped", "In Escrow", "Finalized", "Finalized", "Awaiting Payment", "Disputed", "Finalized", "Cancelled", "Shipped", "Finalized", "In Escrow", "Finalized"];
export const orders: Order[] = statuses.map((status, i) => {
  const l = listings[(i * 11 + 3) % listings.length]!;
  return { id: `ORD-${(0x8f3a2c + i * 4111).toString(16).toUpperCase()}`, vendor: l.vendor, listingId: l.id, item: l.title, qty: 1 + (i % 2), usd: l.price * (1 + (i % 2)), status, date: `2026-${i < 5 ? "12" : "11"}-${String(i < 5 ? 3 - (i % 3) : 28 - i).padStart(2, "0")} ${String(9 + i).padStart(2, "0")}:${String((i * 23) % 60).padStart(2, "0")}`, coin: i % 3 === 0 ? "BTC" : "XMR" };
});

export type Msg = { from: string; at: string; body: string };
export type Conversation = { id: string; with: string; subject: string; unread: number; msgs: Msg[] };
export const conversations: Conversation[] = [
  { id: "c1", with: "greywolf_supply", subject: "Re: ORD-8F3A2C", unread: 2, msgs: [
    { from: "you", at: "2026-12-02 18:04", body: "Hi, placed an order a few hours ago. Any ETA?" },
    { from: "greywolf_supply", at: "2026-12-02 19:40", body: "Hello. Order is being processed, you will receive it within 6 hours." },
    { from: "greywolf_supply", at: "2026-12-03 08:12", body: "Marked as shipped. Please finalize once you confirm. Thanks." } ] },
  { id: "c2", with: "NorthByte", subject: "Bulk pricing question", unread: 1, msgs: [
    { from: "you", at: "2026-11-30 11:22", body: "Do you offer discounts for 5+ licenses?" },
    { from: "NorthByte", at: "2026-11-30 14:51", body: "Yes, 15% off for 5 or more. I can create a custom listing for you." } ] },
  { id: "c3", with: "m0nolith", subject: "Custom request", unread: 0, msgs: [
    { from: "m0nolith", at: "2026-11-25 21:03", body: "Custom listing is up, check my profile." },
    { from: "you", at: "2026-11-25 21:30", body: "Got it, thanks." } ] },
  { id: "c4", with: "support", subject: "Welcome to the market", unread: 0, msgs: [
    { from: "support", at: "2026-10-01 00:00", body: "Welcome. Read the rules, set up PGP 2FA, and never share personal information with anyone." } ] },
];

export type Ticket = { id: string; subject: string; status: "Open" | "Answered" | "Closed"; updated: string; msgs: Msg[] };
export const tickets: Ticket[] = [
  { id: "T-20931", subject: "Deposit not credited after 3 confirmations", status: "Answered", updated: "2026-12-02 16:41", msgs: [
    { from: "you", at: "2026-12-02 10:12", body: "My BTC deposit has 3 confirmations but balance is still 0. TXID in wallet page." },
    { from: "staff_kv", at: "2026-12-02 16:41", body: "Hello. Deposits require 3 confirmations plus up to 30 min for the wallet sync. It has been credited now." } ] },
  { id: "T-20418", subject: "Question about vendor bond", status: "Closed", updated: "2026-11-18 09:02", msgs: [
    { from: "you", at: "2026-11-17 20:00", body: "How much is the vendor bond and is it refundable?" },
    { from: "staff_ae", at: "2026-11-18 09:02", body: "The bond is listed on the Rules page. It is not refundable." } ] },
  { id: "T-21007", subject: "Cannot enable 2FA", status: "Open", updated: "2026-12-03 07:55", msgs: [
    { from: "you", at: "2026-12-03 07:55", body: "Decrypting the 2FA challenge works but the code is rejected." } ] },
];

export type Tx = { date: string; type: "Deposit" | "Withdraw" | "Escrow" | "Refund"; coin: "BTC" | "XMR"; amount: string; conf: string; txid: string };
export const txs: Tx[] = [
  { date: "2026-12-02 10:01", type: "Deposit", coin: "BTC", amount: "+0.004210", conf: "6/3", txid: "9f2c1e8ab3d74f0c6a95e21b7d4c08f3a1e6b29d5c7f40e8a3b1d6c9f02e74a1" },
  { date: "2026-12-01 22:14", type: "Escrow", coin: "XMR", amount: "-0.3120", conf: "-", txid: "internal:ORD-8F4A3B" },
  { date: "2026-11-28 13:40", type: "Deposit", coin: "XMR", amount: "+1.5000", conf: "10/10", txid: "4c7b0e2f9a8d1c3e5b6a7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4a5f6e7d8c" },
  { date: "2026-11-20 08:22", type: "Withdraw", coin: "BTC", amount: "-0.002000", conf: "3/3", txid: "a1b2c3d4e5f60718293a4b5c6d7e8f9012a3b4c5d6e7f8091a2b3c4d5e6f7081" },
  { date: "2026-11-15 17:05", type: "Refund", coin: "XMR", amount: "+0.2210", conf: "-", txid: "internal:ORD-8F6C51" },
];

export const mirrors = [
  { addr: ONION, verified: true, status: "Online" },
  { addr: "rq4n6kd2wz8ubt5lxe3hpy7cmsjaof9gviw2kn6ztrl4xq8hdpe3ymad.onion", verified: true, status: "Online" },
  { addr: "c8vzk3yq7mdtx2wfl5uj9perh6nsgbaoi4kq3vzxw8lt2ypm7ceh5jyd.onion", verified: true, status: "Online" },
  { addr: "h5tw9pq2dln7ykzr4vx8eocm3ufsjbgai6wn2kq9xtl5zrpe8ydh4kqd.onion", verified: true, status: "Slow" },
  { addr: "x2mq8zk4tyvl6wd3phrnj7cusebo9fagi5kx2wq8zlt3ypr6mdh7nvad.onion", verified: false, status: "Unverified - do not use" },
];
export const DEPOSIT_BTC = "bc1q7x3k9m2pz8wvl4ytd6nq0rfsh5jugce3ka8xm2";
export const DEPOSIT_XMR = "84Fq3kZ7mWxV2bN9cPtR5yL1hJ6sD8gA4uE0iO3pQzXk7wB2nM5vC9xT1rY6sL8dF3gH4jK7lA2sD5fG8hJ1kL4zX";
