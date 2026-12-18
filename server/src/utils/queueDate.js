const getQueueDate = (date, timezone) => {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(date);
    const dateParts = Object.fromEntries(
        parts
            .filter(({ type }) => ["year", "month", "day"].includes(type))
            .map(({ type, value }) => [type, value])
    );

    return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
};

export default getQueueDate;
