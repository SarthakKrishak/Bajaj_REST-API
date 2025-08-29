import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Config from env (fallbacks provided)
const FULL_NAME = (process.env.FULL_NAME || "john doe").trim().toLowerCase();
const DOB_DDMMYYYY = (process.env.DOB_DDMMYYYY || "17091999").trim();
const EMAIL = process.env.EMAIL || "john@xyz.com";
const ROLL_NUMBER = process.env.ROLL_NUMBER || "ABCD123";

function makeUserId(fullLower, dob) {
    // replace spaces with underscore
    const slug = fullLower.replace(/\s+/g, "_");
    return `${slug}_${dob}`;
}

function isPureNumberToken(token) {
    // Accept integer tokens like "123", "-5", "0" (no decimals). If decimals required, change here.
    return /^-?\d+$/.test(token);
}

function isPureAlphaToken(token) {
    return /^[A-Za-z]+$/.test(token);
}

function extractAllLettersInOrder(token) {
    // return array of single-letter characters from token in their original order
    const out = [];
    for (const ch of token) {
        if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) out.push(ch);
    }
    return out;
}

function buildConcatStringFromLetters(allLettersArray) {
    // reverse the letters array, then alternate caps starting with UPPER on first char
    const rev = [...allLettersArray].reverse();
    return rev
        .map((ch, idx) => (idx % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase()))
        .join("");
}

app.post("/bfhl", (req, res) => {
    const user_id = makeUserId(FULL_NAME, DOB_DDMMYYYY);

    try {
        // Validate request body
        if (!req.body || !Array.isArray(req.body.data)) {
            return res.status(200).json({
                is_success: false,
                user_id,
                email: EMAIL,
                roll_number: ROLL_NUMBER,
                message: 'Invalid payload: expected JSON body with "data": [ ... ]'
            });
        }

        const data = req.body.data;

        // Convert tokens to strings to ensure consistency (but keep original textual representation)
        const tokens = data.map((t) =>
            t === null || t === undefined ? "" : String(t)
        );

        const odd_numbers = [];
        const even_numbers = [];
        const alphabets = [];
        const special_characters = [];
        let sum = 0;
        const collectedLetters = [];

        for (const tok of tokens) {
            // collect letters for concat_string regardless of token category
            collectedLetters.push(...extractAllLettersInOrder(tok));

            if (isPureNumberToken(tok)) {
                // keep original string in arrays (spec requires numbers returned as strings)
                const n = parseInt(tok, 10);
                // parity determined by absolute value
                const abs = Math.abs(n);
                if (abs % 2 === 0) {
                    even_numbers.push(tok);
                } else {
                    odd_numbers.push(tok);
                }
                sum += n;
            } else if (isPureAlphaToken(tok)) {
                // token is alphabetic-only; include uppercase version in alphabets array
                alphabets.push(tok.toUpperCase());
            } else {
                // any token that is neither purely numeric nor purely alphabetic
                // includes tokens like '&', '-', '1a', 'ab#'
                if (tok.length > 0) special_characters.push(tok);
            }
        }

        const concat_string = buildConcatStringFromLetters(collectedLetters);

        return res.status(200).json({
            is_success: true,
            user_id,
            email: EMAIL,
            roll_number: ROLL_NUMBER,
            odd_numbers,
            even_numbers,
            alphabets,
            special_characters,
            sum: String(sum),
            concat_string
        });
    } catch (err) {
        // Graceful error response while retaining required fields
        return res.status(200).json({
            is_success: false,
            user_id,
            email: EMAIL,
            roll_number: ROLL_NUMBER,
            message: "An unexpected error occurred"
        });
    }
});

// simple health
app.get("/", (req, res) => {
    res.json({ status: "OK", route: "/bfhl" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`BFHL API listening on port ${PORT}`);
});
