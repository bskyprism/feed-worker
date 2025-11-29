declare module 'cloudflare:test' {
    interface ProvidedEnv extends Env {
        BSKY_SERVICE:string;
        BSKY_HANDLE:string;
        BSKY_APP_PASSWORD:string;
        BSKY_DID:string;
        CF_NAME:string;
        WEB_DID:string;
        HOSTNAME:string;
        PUBLIC_KEY_MULTIBASE:string;
        FEED_URI:string;
        SEARCH_QUERY:string;
        CF_ACCOUNT_ID:string;
    }
}
