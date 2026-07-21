/**
 * Token Bucket Rate Limiter Example (Node.js + Redis)
 * 
 * Ye ek basic example hai jo dikhata hai ki Redis ka use karke 
 * Token Bucket algorithm kaise implement hota hai.
 */

const redis = require('redis');
const client = redis.createClient(); // Redis se connect karna

async function isRateLimited(userId) {
    const MAX_TOKENS = 10; // Balti me max 10 sikke aayenge
    const REFILL_RATE = 1; // Har 1 second me 1 sikka dalega
    const key = `rate_limit:${userId}`;

    // Redis me current time check karna
    const currentTime = Math.floor(Date.now() / 1000); 

    // Redis se is user ka data nikalna
    let data = await client.hGetAll(key);
    
    let tokens = parseFloat(data.tokens) || MAX_TOKENS;
    let lastUpdated = parseInt(data.last_updated) || currentTime;

    // Balti me naye sikke add karna (Time difference ke hisaab se)
    let timePassed = currentTime - lastUpdated;
    tokens = Math.min(MAX_TOKENS, tokens + (timePassed * REFILL_RATE));

    // Agar balti me 1 ya usse zyada sikke hain, toh request pass kardo
    if (tokens >= 1) {
        tokens -= 1; // 1 sikka nikal lo
        // Data wapas Redis me save kar do
        await client.hSet(key, {
            tokens: tokens,
            last_updated: currentTime
        });
        return false; // False matlab "Limited NAHI hai", request aage jane do
    } else {
        return true; // True matlab "Limited HAI", request block kar do (HTTP 429)
    }
}

// Example usage:
// app.get('/api/data', async (req, res) => {
//     const isBlocked = await isRateLimited(req.user.id);
//     if (isBlocked) {
//         return res.status(429).send("Bhai limit cross ho gayi, thodi der baad aana!");
//     }
//     res.send("Ye lo tumhara data!");
// });
