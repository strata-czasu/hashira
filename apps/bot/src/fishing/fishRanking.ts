import type { ChatInputCommandInteraction } from "discord.js";

import { PaginatedView } from "@hashira/core";
import { DatabasePaginator, type ExtendedPrismaClient } from "@hashira/db";
import { PaginatorOrder, StaticPaginator } from "@hashira/paginate";

import {
  countBestCatchers,
  countCatchers,
  getBestCatches,
  getCatchCounts,
  getSpeciesRecords,
  getTrophyCounts,
} from "./fishCatchService";
import {
  FISH_PERIOD_LABELS,
  FISH_RANKING_TITLES,
  formatBestCatchRow,
  formatCatchCountRow,
  formatRecordRow,
  formatTrophyRow,
  TROPHY_LEGEND,
} from "./fishMessages";
import { type FishPeriod, type FishRankingView, periodStart } from "./fishPeriod";
import { rankTrophies } from "./fishTrophies";

const PAGE_SIZE = 20;

export const showFishRanking = async (
  prisma: ExtendedPrismaClient,
  itx: ChatInputCommandInteraction<"cached">,
  view: FishRankingView,
  period: FishPeriod,
) => {
  const guildId = itx.guildId;
  const since = periodStart(period);
  const periodTitle = `${FISH_RANKING_TITLES[view]} · ${FISH_PERIOD_LABELS[period]}`;

  switch (view) {
    case "okazy": {
      const paginator = new DatabasePaginator(
        (page) => getBestCatches(prisma, guildId, since, page),
        () => countBestCatchers(prisma, guildId, since),
        { pageSize: PAGE_SIZE, defaultOrder: PaginatorOrder.DESC },
      );
      return new PaginatedView(paginator, periodTitle, (row, index) =>
        formatBestCatchRow(index, row),
      ).render(itx);
    }

    case "polowy": {
      const paginator = new DatabasePaginator(
        (page) => getCatchCounts(prisma, guildId, since, page),
        () => countCatchers(prisma, guildId, since),
        { pageSize: PAGE_SIZE, defaultOrder: PaginatorOrder.DESC },
      );
      return new PaginatedView(paginator, periodTitle, (row, index) =>
        formatCatchCountRow(index, row.userId, row.count),
      ).render(itx);
    }

    // Records and trophies are always all-time
    case "trofea": {
      const standings = rankTrophies(await getTrophyCounts(prisma, guildId));
      const paginator = new StaticPaginator({ items: standings, pageSize: PAGE_SIZE });
      return new PaginatedView(
        paginator,
        FISH_RANKING_TITLES.trofea,
        (standing, index) => formatTrophyRow(index, standing),
        false,
        TROPHY_LEGEND,
      ).render(itx);
    }

    case "rekordy": {
      const records = await getSpeciesRecords(prisma, guildId);
      const paginator = new StaticPaginator({ items: records, pageSize: PAGE_SIZE });
      return new PaginatedView(paginator, FISH_RANKING_TITLES.rekordy, ({ fish, record }) =>
        formatRecordRow(fish, record),
      ).render(itx);
    }
  }
};
