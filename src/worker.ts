import { onRequestGet } from "../functions/api/yahoo/chart";

export default {
  async fetch(request: Request, env: { ASSETS: Fetcher }) {
    const url = new URL(request.url);
    if (url.pathname === "/api/yahoo/chart") {
      if (request.method !== "GET") {
        return new Response("Method Not Allowed", { status: 405 });
      }
      return onRequestGet({ request });
    }
    return env.ASSETS.fetch(request);
  },
};