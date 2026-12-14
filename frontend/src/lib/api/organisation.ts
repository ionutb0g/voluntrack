import { currentAccount } from "./auth.ts";
import { organisations, organisationProfiles } from "./mock/db.ts";

function ownId() {
    const account = currentAccount();
    if (account?.accountType !== "organisation") throw new Error("Acces interzis.");
    return account.organisationId;
}

export function ownProfile() {
    const id = ownId();
    return { ...organisations[id], ...organisationProfiles[id] };
}

export async function saveLogo(file: File) {
    const id = ownId();
    if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
    )
        throw new Error("Alege o imagine JPG, PNG sau WebP de cel mult 5 MB.");
    const image = await createImageBitmap(file);
    try {
        const canvas = document.createElement("canvas");
        const size = Math.min(image.width, image.height);
        canvas.width = canvas.height = Math.min(size, 512);
        const context = canvas.getContext("2d");
        if (!context) throw new Error();
        context.drawImage(
            image,
            (image.width - size) / 2,
            (image.height - size) / 2,
            size,
            size,
            0,
            0,
            canvas.width,
            canvas.height,
        );
        localStorage.setItem("voluntrack.logo." + id, canvas.toDataURL("image/webp", 0.9));
    } finally {
        image.close();
    }
}
