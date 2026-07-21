# Rate Limiter - Quick Revision (Hinglish)

*Pura detail padhne ke liye [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/01-rate-limter/README.md) check karein.*

## Short Notes

- **Kya hai?** Traffic police jo limit se zyada requests ko block karti hai.
- **Kyu chahiye?** Hackers aur heavy traffic se server ko crash hone se bachane ke liye.
- **Data kahan save hota hai?** Redis (Super fast RAM database).
- **Error code:** `429 Too Many Requests`.
- **Best Algorithm:** Token Bucket (Balti me sikke wala logic).
- **Fail-Open Policy:** Agar Rate Limiter fail ho jaye, toh sabko paas hone do taaki main app chalta rahe.
