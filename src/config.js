/* ---------- settings: the only part to change per install ---------- */
// The private channel that holds the queue (shoots, crew names, contact and bank details). Members read it; guests read only.
// Tun owner, Jumu member or bot (they edit); Prae, Pro and their agents as guests (they read).
const CHANNEL_ID = "14b020ce-18bc-4bf1-adbb-d3819ca8035c"; // #Cameraman Queue on perspective.megatech.network
// The private channel for ID numbers, addresses, ID cards and receipt files: only Tun and Jumu as members.
// Leave "" to keep everything in CHANNEL_ID.
const PRIVATE_CHANNEL_ID = "3c76de01-e1d3-4781-8290-08c563e45968"; // #Cameraman Queue · Private
// Optional second lock: only records signed by these keys count (npub or hex). [] = anyone who may post.
const EDITORS = [
  "d7a1cd0b88befd6acdcce5622437fe6ec5ebdef8f50d72e598279691a4030572", // TUNTUN (Tun)
  "fdc026904845c1319f3d963bdb15c8fd4456f01887688e4dd6798d257554bb73", // Jumu, Tun's agent
  "f3ea138042d8ef5f11824f981993b4e7370943fbfcba471bdf09adfad679e142", // cameraman-queue-setup (loaded the history, 2026-12-16)
];
