const portValue = process.env.PORT ?? "3000";
const parsedPort = Number(portValue);

if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
}

for (const name of ["JWT_SECRET", "TICKET_SECRET"]) {
    if (typeof process.env[name] !== "string" || process.env[name].length < 32) {
        throw new Error(`${name} must be set in .env and contain at least 32 characters.`);
    }
}

export const config = Object.freeze({
    port: parsedPort
});
