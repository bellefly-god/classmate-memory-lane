import { describe, expect, it } from "vitest";
import { Route as MemoryRoute } from "@/routes/classes.$classId.memories.$memoryId";
import { Route as YearRoute } from "@/routes/classes.$classId.years.$year";

const classId = "class-545ea639";
const memory = { id: "sample-memory", classId, title: "Our graduation", year: 2024 };
const publicData = {
  classes: [{ id: classId, isSample: true, chapters: [] }],
  memories: [memory],
};

async function memoryHead(data: unknown = publicData, id = classId, memoryId = memory.id) {
  const head = MemoryRoute.options.head!;
  return head({ params: { classId: id, memoryId }, matches: [{ loaderData: data }] } as Parameters<
    typeof head
  >[0]);
}

async function yearHead(data: unknown = publicData, year = "2024", id = classId) {
  const head = YearRoute.options.head!;
  return head({ params: { classId: id, year }, matches: [{ loaderData: data }] } as Parameters<
    typeof head
  >[0]);
}

const excluded = {
  meta: expect.arrayContaining([{ name: "robots", content: "noindex, nofollow" }]),
};

describe("Public sample content SEO", () => {
  it("indexes an existing memory in a live public sample with its own canonical", async () => {
    expect(await memoryHead()).toEqual(
      expect.objectContaining({
        meta: expect.arrayContaining([{ name: "robots", content: "index, follow" }]),
        links: [
          {
            rel: "canonical",
            href: `https://ouryearbook.pagecleans.com/classes/${classId}/memories/${memory.id}`,
          },
        ],
      }),
    );
  });

  it("indexes only a populated sample year", async () => {
    expect(await yearHead()).toEqual(
      expect.objectContaining({
        meta: expect.arrayContaining([{ name: "robots", content: "index, follow" }]),
        links: [
          {
            rel: "canonical",
            href: `https://ouryearbook.pagecleans.com/classes/${classId}/years/2024`,
          },
        ],
      }),
    );
  });

  it.each([
    null,
    { classes: [], memories: [memory] },
    {
      classes: [{ id: classId, isSample: false, chapters: [] }],
      memories: [memory],
    },
    { classes: [{ id: classId, chapters: [] }], memories: [memory] },
  ])("keeps both routes excluded without explicit live sample ownership (%j)", async (data) => {
    expect(await memoryHead(data)).toEqual(expect.objectContaining(excluded));
    expect(await yearHead(data)).toEqual(expect.objectContaining(excluded));
  });

  it("does not open other classes even if their sample flag is true", async () => {
    const data = {
      classes: [{ id: "private-class", isSample: true }],
      memories: [{ ...memory, classId: "private-class" }],
    };
    expect(await memoryHead(data, "private-class")).toEqual(expect.objectContaining(excluded));
    expect(await yearHead(data, "2024", "private-class")).toEqual(
      expect.objectContaining(excluded),
    );
  });

  it("does not index a missing or cross-class memory or leak its title", async () => {
    const data = {
      ...publicData,
      memories: [{ ...memory, classId: "private-class", title: "Private secret" }],
    };
    const result = await memoryHead(data);
    expect(result).toEqual(expect.objectContaining(excluded));
    expect(JSON.stringify(result)).not.toContain("Private secret");
    expect(await memoryHead(publicData, classId, "missing")).toEqual(
      expect.objectContaining(excluded),
    );
  });

  it.each(["2023", "02024", "2024.0", "", "NaN"])(
    "excludes missing or noncanonical year %s",
    async (year) => {
      expect(await yearHead(publicData, year)).toEqual(expect.objectContaining(excluded));
    },
  );

  it("keeps empty sample books excluded", async () => {
    expect(await yearHead({ ...publicData, memories: [] })).toEqual(
      expect.objectContaining(excluded),
    );
  });

  it("also opens existing content in the second curated sample book", async () => {
    const secondId = "class-d41ef556";
    const data = {
      classes: [{ id: secondId, isSample: true, chapters: [] }],
      memories: [{ ...memory, classId: secondId }],
    };
    expect(await memoryHead(data, secondId)).toEqual(
      expect.objectContaining({
        meta: expect.arrayContaining([{ name: "robots", content: "index, follow" }]),
      }),
    );
    expect(await yearHead(data, "2024", secondId)).toEqual(
      expect.objectContaining({
        meta: expect.arrayContaining([{ name: "robots", content: "index, follow" }]),
      }),
    );
  });
});
