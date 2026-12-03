/**
 * Cloudflare Worker entrypoint: serves Static Assets / SPA routes and runs
 * a scheduled keep-alive ping against the Render backend API every 5 minutes.
 */
async function pingBackendHealth(healthUrl: string): Promise<{ status: number; ok: boolean; durationMs: number }> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(healthUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Cloudflare-Worker-KeepAlive/1.0",
        Accept: "application/json"
      },
      signal: controller.signal
    });
    // Cancel body stream immediately without buffering payload into Worker memory
    await response.body?.cancel();
    return {
      status: response.status,
      ok: response.ok,
      durationMs: Date.now() - startedAt
    };
  } finally {
    clearTimeout(timeout);
  }
}

const workerHandler = {
  async fetch(request: Request, env: Env): Promise<Response> {
    return env.ASSETS.fetch(request);
  },

  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    const healthUrl = env.BACKEND_HEALTH_URL;
    let attempt = 1;
    let result = await pingBackendHealth(healthUrl).catch((error) => {
      console.error(
        JSON.stringify({
          event: "backend_keepalive_error",
          attempt,
          cron: controller.cron,
          scheduledTime: controller.scheduledTime,
          url: healthUrl,
          error: error instanceof Error ? error.message : String(error)
        })
      );
      return null;
    });

    // Brief retry once if Render returned a transient error or timed out while waking
    if (!result || !result.ok) {
      attempt = 2;
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      try {
        result = await pingBackendHealth(healthUrl);
      } catch (error) {
        console.error(
          JSON.stringify({
            event: "backend_keepalive_failed",
            attempt,
            cron: controller.cron,
            scheduledTime: controller.scheduledTime,
            url: healthUrl,
            error: error instanceof Error ? error.message : String(error)
          })
        );
        throw error;
      }
    }

    if (!result.ok) {
      console.error(
        JSON.stringify({
          event: "backend_keepalive_unhealthy",
          attempt,
          cron: controller.cron,
          scheduledTime: controller.scheduledTime,
          url: healthUrl,
          status: result.status,
          durationMs: result.durationMs
        })
      );
      throw new Error(`Keep-alive ping returned HTTP ${result.status}`);
    }

    console.log(
      JSON.stringify({
        event: "backend_keepalive_ok",
        attempt,
        cron: controller.cron,
        scheduledTime: controller.scheduledTime,
        url: healthUrl,
        status: result.status,
        durationMs: result.durationMs
      })
    );
  }
} satisfies ExportedHandler<Env>;

export default workerHandler;
