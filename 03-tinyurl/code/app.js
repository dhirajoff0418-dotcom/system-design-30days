/**
 * TinyURL Service Example (Node.js + Express)
 * 
 * Ye basic code dikhata hai ki ek lamba link kaise chhota banta hai,
 * aur click karne par kaise wapas lambe link par redirect hota hai.
 */

const express = require('express');
const app = express();
app.use(express.json());

// Fake Database (Asal me DynamoDB ya MongoDB hoga)
const urlDatabase = {}; 

/**
 * Ye KGS (Key Generation Service) ka chhota sa roop hai.
 * Asal system me KGS pehle se keys bana ke rakhta hai.
 */
function getUniqueKeyFromKGS() {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let key = '';
    for (let i = 0; i < 7; i++) {
        key += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return key;
}

// 1. API: Naya Link Banane ke liye (Write)
app.post('/api/v1/shorten', (req, res) => {
    const longUrl = req.body.long_url;

    if (!longUrl) {
        return res.status(400).send("Bhai lamba URL toh daal!");
    }

    // KGS se unique 7-letter key le aao (Jaise 'aB3x9Zk')
    const shortCode = getUniqueKeyFromKGS();

    // Database me link save kar lo
    urlDatabase[shortCode] = longUrl;

    // User ko chhota link wapas bhej do
    res.status(201).json({
        short_url: `http://tiny.url/${shortCode}`,
        long_url: longUrl,
        message: "Badhai ho! Chhota link ban gaya."
    });
});

// 2. API: Chhote link par click karke redirect hone ke liye (Read)
app.get('/:shortCode', (req, res) => {
    const shortCode = req.params.shortCode;

    // Database se check karo ki is chhote code ka asli link kya hai
    const originalUrl = urlDatabase[shortCode];

    if (originalUrl) {
        // HTTP 302 (Temporary Redirect) karke asli URL par bhej do
        // (302 isliye taaki har click track ho sake)
        res.redirect(302, originalUrl);
    } else {
        // Agar link nahi mila, toh Error bhej do
        res.status(404).send("Link nahi mila ya expire ho gaya hai!");
    }
});

// Server Start Karna
app.listen(3000, () => {
    console.log("TinyURL ka chhota sa server port 3000 par chal raha hai...");
});
