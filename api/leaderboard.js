function parseCSV(csv) {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    const next = csv[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(value);
      value = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;

      row.push(value);
      if (row.some(cell => cell.trim() !== "")) rows.push(row);

      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  row.push(value);
  if (row.some(cell => cell.trim() !== "")) rows.push(row);

  if (!rows.length) return [];

  const headers = rows.shift().map(header => header.trim());

  return rows.map(columns => {
    const item = {};

    headers.forEach((header, index) => {
      item[header] = (columns[index] || "").trim();
    });

    return item;
  });
}

export default async function handler(req, res) {
  res.setHeader(
    "Access-Control-Allow-Origin",
    "https://stakegamer.github.io"
  );

  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  const token = process.env.STAKE_API_TOKEN;

  if (!token) {
    return res.status(500).json({
      success: false,
      message: "Stake API token is not configured"
    });
  }

  try {
    const params = new URLSearchParams({
      timePeriod: "currentMonth",
      isStakeExclusive: "false",
      limit: "50",
      offset: "0"
    });

    const response = await fetch(
      `https://api.stake.com/affiliate/leaderboard?${params}`,
      {
        method: "GET",
        headers: {
          "x-access-token": token,
          "Accept": "text/csv"
        }
      }
    );

    const csv = await response.text();

    if (!response.ok) {
      console.error("Stake API error:", response.status, csv);

      return res.status(response.status).json({
        success: false,
        message: "Stake API request failed",
        status: response.status
      });
    }

    const data = parseCSV(csv);

    const rows = data.map(item => ({
      rank: Number(item.rank) || 0,
      user_name: item.user_name || "",
      campaign_code: item.campaign_code || "",
      total_wagered_amount: Number(
        item["total_wagered_amount (USD)"]
      ) || 0,
      total_weighted_amount: Number(
        item["total_weighted_amount (USD)"]
      ) || 0,
      last_updated_at: item.last_updated_at || ""
    }));

    return res.status(200).json({
      success: true,
      last_updated_at: rows[0]?.last_updated_at || null,
      total: rows.length,
      rows
    });

  } catch (error) {
    console.error("Leaderboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load leaderboard"
    });
  }
}
