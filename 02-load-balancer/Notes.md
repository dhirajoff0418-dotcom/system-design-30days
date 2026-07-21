# Load Balancer - Quick Revision (Hinglish)

*Pura detail padhne ke liye [README.md](file:///c:/Users/dhiraj.singh/Desktop/system-design-30days/02-load-balancer/README.md) check karein.*

## Short Notes

- **Kya hai?** Aage baitha ek guard jo decide karta hai ki kaunsa user kis server par jayega.
- **Kyu chahiye?** Taaki ek server par load na pade, aur agar koi server jal jaye toh bhi website chalti rahe.
- **Algorithm:** 
  - **Round Robin:** Sabko baari-baari kaam dena.
  - **Least Connections:** Jo free baitha hai, usko kaam dena.
- **Health Check:** LB har thodi der me servers ko message bhej kar check karta hai ki wo zinda hain ya mar gaye.
- **Layer 4 vs Layer 7:** Layer 4 fast hota hai aur andha hota hai (sirf IP dekhta hai). Layer 7 smart hota hai (link/message padh kar decision leta hai).
