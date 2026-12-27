require("dotenv").config();
const prisma = require("./prismaClient");
const { gravatarUrl } = require("../lib/gravatar");

async function main() {
    const users = await prisma.user.findMany({
        where: { avatarUrl: null },
        select: { id: true, username: true },
    });

    for (const u of users) {
        await prisma.user.update({
            where: { id: u.id },
            data: { avatarUrl: gravatarUrl(u.username) },
        });
    }
    console.log(`Backfilled ${users.length} users.`);
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());