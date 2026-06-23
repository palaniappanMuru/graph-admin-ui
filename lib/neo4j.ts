import neo4j, { Driver } from "neo4j-driver";

// Server-only singleton. This file must never be imported from a "use client" component.
let driver: Driver | undefined;

function getDriver(): Driver {
  if (!driver) {
    const uri = process.env.NEO4J_URI ?? "bolt://localhost:7687";
    const user = process.env.NEO4J_USERNAME ?? "neo4j";
    const password = process.env.NEO4J_PASSWORD ?? "";
    driver = neo4j.driver(uri, neo4j.auth.basic(user, password));
  }
  return driver;
}

export async function runQuery<T = Record<string, unknown>>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const session = getDriver().session({
    database: process.env.NEO4J_DATABASE ?? "neo4j",
  });
  try {
    const result = await session.executeWrite((tx) => tx.run(cypher, params));
    return result.records.map((record) => {
      const obj: Record<string, unknown> = {};
      for (const key of record.keys) {
        obj[key as string] = record.get(key as string);
      }
      return obj as T;
    });
  } finally {
    await session.close();
  }
}

export async function runRead<T = Record<string, unknown>>(
  cypher: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const session = getDriver().session({
    database: process.env.NEO4J_DATABASE ?? "neo4j",
  });
  try {
    const result = await session.executeRead((tx) => tx.run(cypher, params));
    return result.records.map((record) => {
      const obj: Record<string, unknown> = {};
      for (const key of record.keys) {
        obj[key as string] = record.get(key as string);
      }
      return obj as T;
    });
  } finally {
    await session.close();
  }
}
