export class ApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
    }
}

let csrf: string | undefined;
export async function request<T>(
    path: string,
    method = "GET",
    data?: object,
    revision?: number,
): Promise<T> {
    const headers = new Headers({ Accept: "application/json" });
    if (method !== "GET") {
        csrf ??= (await request<{ csrfToken: string }>("auth/csrf/")).csrfToken;
        headers.set("X-CSRFToken", csrf);
    }
    if (revision !== undefined) headers.set("If-Match", '"' + revision + '"');
    const multipart = data instanceof FormData;
    if (data && !multipart) headers.set("Content-Type", "application/json");
    const response = await fetch("/api/" + path, {
        method,
        headers,
        credentials: "same-origin",
        cache: "no-store",
        body: multipart ? data : JSON.stringify(data),
    });
    if ((path.startsWith("auth/") && method !== "GET") || response.status === 403) csrf = undefined;
    if (response.status === 204) return undefined as T;
    const result = await response.json().catch(() => {
        throw new ApiError("Serverul nu este disponibil.", response.status);
    });
    if (!response.ok)
        throw new ApiError(result?.error ?? "Cererea nu a putut fi procesată.", response.status);
    return result;
}

export async function optional<T>(path: string, statuses = [404]) {
    try {
        return await request<T>(path);
    } catch (error) {
        if (error instanceof ApiError && statuses.includes(error.status)) return null;
        throw error;
    }
}
