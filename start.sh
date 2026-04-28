#!/bin/bash
echo "================================================"
echo "  Smart Attendance System — Auto Startup"
echo "================================================"

# Start Backend
echo "[1/3] Starting Backend..."
cd backend && mvn spring-boot:run &
BACKEND_PID=$!
echo "  Backend starting (PID $BACKEND_PID)..."
sleep 15

# Start Frontend
echo "[2/3] Starting Frontend..."
cd ../frontend && npm run dev &
FRONTEND_PID=$!
sleep 3

echo "[3/3] Opening browser..."
sleep 2
xdg-open http://localhost:5173 2>/dev/null || open http://localhost:5173 2>/dev/null

echo ""
echo "================================================"
echo "  Website:  http://localhost:5173"
echo "  Backend:  http://localhost:8080"
echo "  Login:    alice@attendance.edu / Student@123"
echo ""
echo "  Face Engine: cd python-engine && python face_engine.py"
echo "================================================"

wait $BACKEND_PID
