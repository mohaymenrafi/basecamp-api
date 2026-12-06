import type { Model, PopulateOptions, QueryFilter } from "mongoose";

export async function paginate<T>(query: {
  model: Model<T>;
  filter: QueryFilter<T>;
  page: number;
  limit: number;
  sort?: Record<string, 1 | -1>;
  populate?: string | PopulateOptions | (string | PopulateOptions)[];
  select?: string;
}) {
  const {
    model,
    page,
    filter,
    limit,
    sort = { _id: -1 },
    populate,
    select,
  } = query;

  const skip = (page - 1) * limit;
  const findQuery = model.find(filter).sort(sort).skip(skip).limit(limit);
  if (typeof populate === "string") {
    findQuery.populate(populate);
  } else if (populate) {
    findQuery.populate(populate);
  }
  if (select) findQuery.select(select);

  const [items, total] = await Promise.all([
    findQuery,
    model.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);

  const hasNextPage = page < totalPages;

  const hasPrevPage = page > 1;

  return {
    items,
    pagination: { total, totalPages, hasNextPage, hasPrevPage, page, limit },
  };
}
