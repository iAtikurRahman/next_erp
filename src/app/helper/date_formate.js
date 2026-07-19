const formatMySQLDate = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);

  const pad = (n) => n.toString().padStart(2, "0");

  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  const seconds = pad(d.getSeconds());

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};


const formatMySQLDate2iso = (isoDate) => {
  if (!isoDate) return null;
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return null;

  const pad = (n) => n.toString().padStart(2, "0");

  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  const seconds = pad(d.getSeconds());

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};


const formatDatePlus6 = (dateStr) => {
  if (!dateStr) return null; // return null if input is null/undefined
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null; // invalid date check
  d.setHours(d.getHours() + 6); // add +6 hours
  return d.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
};


export { formatMySQLDate, formatMySQLDate2iso, formatDatePlus6 };

// Usage example:
// const formattedDate = formatMySQLDate("2024-06-15");
// console.log(formattedDate); // Outputs: "2024-06-15 00:00:00"