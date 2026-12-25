export default function handler(req, res) {
  res.status(200).json({
    success: true,
    message: "Stake Gamer API is running!"
  });
}
