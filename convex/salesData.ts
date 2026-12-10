import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { SAMPLE_SALES } from "./sampleData";


export const initializeSalesData = mutation({
  args: {},
  handler: async (ctx) => {
    // Check if data already exists
    const existingData = await ctx.db.query("salesData").first();
    if (existingData) {
      return { message: "Data already initialized" };
    }

    // Insert mock data
    for (const data of SAMPLE_SALES) {
      await ctx.db.insert("salesData", data);
    }

    return { message: "Sales data initialized successfully" };
  },
});

export const getSalesData = query({
  args: {
    year: v.optional(v.number()),
    minRevenue: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let data;

    if (args.year !== undefined) {
      data = await ctx.db
        .query("salesData")
        .withIndex("by_year", (q) => q.eq("year", args.year!))
        .collect();
    } else {
      data = await ctx.db.query("salesData").collect();
    }

    // Apply revenue filter if provided
    if (args.minRevenue !== undefined) {
      return data.filter(item => item.revenue >= args.minRevenue!);
    }

    return data;
  },
});

export const getYearlySummary = query({
  args: {},
  handler: async (ctx) => {
    const allData = await ctx.db.query("salesData").collect();
    
    const yearlyData = allData.reduce((acc, item) => {
      if (!acc[item.year]) {
        acc[item.year] = { year: item.year, totalRevenue: 0, totalUnits: 0 };
      }
      acc[item.year].totalRevenue += item.revenue;
      acc[item.year].totalUnits += item.units;
      return acc;
    }, {} as Record<number, { year: number; totalRevenue: number; totalUnits: number }>);

    return Object.values(yearlyData).sort((a, b) => a.year - b.year);
  },
});
