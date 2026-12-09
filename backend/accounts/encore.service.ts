import { Service } from "encore.dev/service";

// Ayware's single account system: the account list (`public.users`) and the gateway's auth handler, which checks
// the Firebase ID token and opens the account on first use.
export default new Service("accounts");
