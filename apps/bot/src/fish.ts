import { sleep } from "bun";
import { addMinutes, isAfter, secondsToMilliseconds } from "date-fns";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  channelLink,
  PermissionFlagsBits,
  TimestampStyles,
  time,
} from "discord.js";

import { Hashira } from "@hashira/core";
import type { ExtendedPrismaClient } from "@hashira/db";

import { base } from "./base";
import { saveCatch } from "./fishing/fishCatchService";
import { formatCatchMessage, formatForcedCatchMessage } from "./fishing/fishMessages";
import { rollCatch } from "./fishing/fishSize";
import { FISH_TABLE, getFishById } from "./fishing/fishTable";
import { ensureUserExists } from "./util/ensureUsersExist";
import { errorFollowUp } from "./util/errorFollowUp";
import { waitForButtonClick } from "./util/singleUseButton";
import { weightedRandom } from "./util/weightedRandom";

export const checkIfCanFish = async (
  prisma: ExtendedPrismaClient,
  userId: string,
  guildId: string,
): Promise<[boolean, Date]> => {
  const fishing = await prisma.fishCatch.findFirst({
    where: { userId, guildId },
    orderBy: { timestamp: "desc" },
  });

  const lastFishing = fishing?.timestamp ?? new Date(0);
  const nextFishing = addMinutes(lastFishing, 60);
  const canFish = isAfter(new Date(), nextFishing);

  return [canFish, nextFishing];
};

export const fish = new Hashira({ name: "fish" })
  .use(base)
  .command("wedka", (command) =>
    command
      .setDMPermission(false)
      .setDescription("Nielegalny połów ryb")
      .handle(async ({ prisma, messageQueue }, _, itx) => {
        if (!itx.inCachedGuild()) return;

        await itx.deferReply();

        await ensureUserExists(prisma, itx.user);

        const [canFish, nextFishing] = await checkIfCanFish(prisma, itx.user.id, itx.guildId);

        if (!canFish) {
          await itx.editReply({
            content: `Dalej masz PZW na karku. Następną rybę możesz wyłowić ${time(nextFishing, TimestampStyles.RelativeTime)}`,
          });
          await sleep(secondsToMilliseconds(5));
          await itx.deleteReply();
          return;
        }

        const fishCatch = rollCatch(weightedRandom(FISH_TABLE, (fish) => fish.weight));

        const feedback = await saveCatch(prisma, itx.guildId, itx.user.id, fishCatch);

        const reminderButton = new ButtonBuilder()
          .setCustomId("fish_reminder")
          .setLabel("Przypomnij mi za godzinę")
          .setStyle(ButtonStyle.Secondary);

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(reminderButton);

        const response = await itx.editReply({
          content: formatCatchMessage(itx.user.id, fishCatch, feedback),
          components: [row],
          // The previous record holder is named, not pinged
          allowedMentions: { parse: [] },
        });

        const clickInfo = await waitForButtonClick(
          response,
          "fish_reminder",
          { minutes: 1 },
          (interaction) => interaction.user.id === itx.user.id,
        );

        if (!clickInfo.interaction) {
          return await clickInfo.removeButton();
        }

        await Promise.all([
          clickInfo.interaction.reply({
            content: "Przypomnę Ci o łowieniu za godzinę!",
            flags: "Ephemeral",
          }),
          clickInfo.editButton((builder) =>
            builder
              .setDisabled(true)
              .setLabel("Widzimy się za godzinę")
              .setStyle(ButtonStyle.Success),
          ),
          messageQueue.push(
            "reminder",
            {
              userId: itx.user.id,
              guildId: itx.guildId,
              text: `Możesz znowu łowić ryby! Udaj się nad wodę i spróbuj szczęścia! (${channelLink(itx.channelId, itx.guildId)})`,
            },
            addMinutes(itx.createdAt, 60),
          ),
        ]);

        await sleep(secondsToMilliseconds(15));

        await clickInfo.removeButton();
      }),
  )
  .group("wedka-admin", (group) =>
    group
      .setDescription("Administracja łowienia ryb")
      .setDMPermission(false)
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addCommand("force-fish", (command) =>
        command
          .setDescription("Zmusza użytkownika do złowienia ryby o konkretnym ID")
          .addUser("user", (option) =>
            option.setDescription("Użytkownik który ma złowić rybę").setRequired(true),
          )
          .addString("fish-id", (option) =>
            option
              .setDescription("ID ryby do złowienia")
              .setRequired(true)
              .addChoices(
                ...FISH_TABLE.map((fish) => ({
                  name: `${fish.id}: ${fish.name.nominative}`,
                  value: fish.id,
                })),
              ),
          )
          .handle(async ({ prisma }, { user, "fish-id": fishId }, itx) => {
            if (!itx.inCachedGuild()) return;

            await ensureUserExists(prisma, user);

            const fish = getFishById(fishId);

            if (!fish) {
              return errorFollowUp(itx, "Błąd: Nie znaleziono ryby o tym ID");
            }

            await itx.reply({
              content: formatForcedCatchMessage(user.toString(), rollCatch(fish)),
              flags: "Ephemeral",
            });
          }),
      ),
  );
