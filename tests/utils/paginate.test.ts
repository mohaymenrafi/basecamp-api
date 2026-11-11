import { describe, expect, it, vi } from "vitest";
import { paginate } from "../../src/utils/paginate.ts";
import type { Model } from "mongoose";

function createFakeModel({ items = [] as unknown[], total = 0 } = {}) {
  const query = {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),

    then: (
      resolve: (v: unknown[]) => unknown,
      reject: (e: unknown) => unknown,
    ) => Promise.resolve(items).then(resolve, reject),
  };

  const model = {
    find: vi.fn().mockReturnValue(query),
    countDocuments: vi.fn().mockResolvedValue(total),
  };

  return { model: model as unknown as Model<any>, query, fake: model };
}

describe("paginate", () => {
  describe("query building", () => {
    it("skips 0 documents on page 1", async () => {
      const { model, query } = createFakeModel();

      await paginate({ model, filter: {}, page: 1, limit: 10 });

      expect(query.skip).toHaveBeenCalledWith(0);
      expect(query.limit).toHaveBeenCalledWith(10);
    });

    it("skips (page - 1) * limit documents on later pages", async () => {
      const { model, query } = createFakeModel();

      await paginate({ model, filter: {}, limit: 10, page: 3 });

      expect(query.skip).toHaveBeenCalledWith(20);
    });

    it("uses the same filter for find and countDocuments", async () => {
      const { model, fake } = createFakeModel();

      const filter = { projectId: "abc" };

      await paginate({ model, filter, page: 0, limit: 10 });

      expect(fake.find).toHaveBeenCalledWith(filter);
      expect(fake.countDocuments).toHaveBeenCalledWith(filter);
    });

    it("uses a custom sort when given", async () => {
      const { model, query } = createFakeModel();

      await paginate({
        model,
        filter: {},
        page: 1,
        limit: 10,
        sort: { createdAt: -1 },
      });
      expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    });
    it("only calls populate and select when they are given", async () => {
      const { model, query } = createFakeModel();

      await paginate({ model, filter: {}, page: 1, limit: 10 });

      expect(query.populate).not.toHaveBeenCalled();
      expect(query.select).not.toHaveBeenCalled();
    });
    it("passes populate and select through", async () => {
      const { model, query } = createFakeModel();

      await paginate({
        model,
        filter: {},
        page: 1,
        limit: 10,
        populate: "createdBy",
        select: "-password",
      });

      expect(query.populate).toHaveBeenCalledWith("createdBy");
      expect(query.select).toHaveBeenCalledWith("-password");
    });
  });

  describe("result", () => {
    it("return the items from the query", async () => {
      const items = [
        {
          name: "a",
        },
        {
          name: "b",
        },
      ];

      const { model } = createFakeModel({ items, total: 2 });

      const result = await paginate({ model, filter: {}, page: 1, limit: 10 });

      expect(result.items).toEqual(items);
    });

    it.each([
      // name                     total page limit totalPages hasNext hasPrev
      ["first of several pages", 25, 1, 10, 3, true, false],
      ["middle page", 25, 2, 10, 3, true, true],
      ["last page (partial)", 25, 3, 10, 3, false, true],
      ["exact multiple of limit", 20, 2, 10, 2, false, true],
      ["single page", 5, 1, 10, 1, false, false],
      ["no results at all", 0, 1, 10, 0, false, false],
      ["page past the end", 25, 5, 10, 3, false, true],
    ])(
      "%s",
      async (
        _name,
        total,
        page,
        limit,
        totalPages,
        hasNextPage,
        hasPrevPage,
      ) => {
        const { model } = createFakeModel({ total });

        const result = await paginate({ model, filter: {}, page, limit });

        expect(result.pagination).toEqual({
          total,
          totalPages,
          hasNextPage,
          hasPrevPage,
          page,
          limit,
        });
      },
    );
  });
});
