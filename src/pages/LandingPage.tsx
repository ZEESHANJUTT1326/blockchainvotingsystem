import { Link } from "react-router-dom";
import { Vote, Shield, Lock, BarChart3, Wallet, Users } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-900">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 via-transparent to-purple-500/10"></div>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-cyan-500/5 rounded-full blur-3xl"></div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 mb-8 shadow-lg shadow-cyan-500/25">
              <Vote className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-5xl md:text-7xl font-bold text-white mb-6">
              Blockchain <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">Voting</span> System
            </h1>
            <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10">
              A decentralized voting platform built on Polygon. Secure, transparent, and tamper-proof elections powered by blockchain technology.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/admin/login"
                className="inline-flex items-center justify-center px-8 py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-lg shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 hover:scale-105 transition-all duration-200"
              >
                Admin Portal
              </Link>
              <Link
                to="/voter/login"
                className="inline-flex items-center justify-center px-8 py-4 rounded-xl bg-slate-800 border border-slate-700 text-white font-semibold text-lg hover:bg-slate-700 hover:border-cyan-500/50 transition-all duration-200"
              >
                Voter Portal
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="text-3xl md:text-4xl font-bold text-center text-white mb-4">Why Blockchain Voting?</h2>
        <p className="text-slate-400 text-center max-w-2xl mx-auto mb-16">
          Our platform leverages the power of blockchain to ensure every vote counts and remains permanently recorded.
        </p>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <FeatureCard
            icon={<Shield className="w-6 h-6" />}
            title="Secure & Transparent"
            description="Every vote is cryptographically secured and publicly verifiable on the blockchain."
          />
          <FeatureCard
            icon={<Lock className="w-6 h-6" />}
            title="Tamper-Proof"
            description="Once recorded, votes cannot be altered or deleted, ensuring election integrity."
          />
          <FeatureCard
            icon={<Wallet className="w-6 h-6" />}
            title="MetaMask Integration"
            description="Simple wallet integration for seamless blockchain interaction."
          />
          <FeatureCard
            icon={<Users className="w-6 h-6" />}
            title="Dual Access"
            description="Separate portals for administrators and voters with appropriate permissions."
          />
          <FeatureCard
            icon={<BarChart3 className="w-6 h-6" />}
            title="Live Results"
            description="Real-time vote counting with transparent results after election ends."
          />
          <FeatureCard
            icon={<Vote className="w-6 h-6" />}
            title="One Vote Policy"
            description="Smart contract enforces one vote per voter, preventing double voting."
          />
        </div>
      </div>

      {/* How It Works */}
      <div className="bg-slate-800/50 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-white mb-16">How It Works</h2>

          <div className="grid md:grid-cols-4 gap-8">
            <Step number="1" title="Admin Creates Election" description="Administrators set up elections with candidates and voting period." />
            <Step number="2" title="Voters Registered" description="Eligible voters receive credentials via email for secure access." />
            <Step number="3" title="Cast Your Vote" description="Connect MetaMask, select your candidate, and sign the transaction." />
            <Step number="4" title="Verified Results" description="Results are publicly available and verifiable on Polygonscan." />
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-8 md:p-12 text-center border border-slate-700">
          <h3 className="text-2xl md:text-3xl font-bold text-white mb-4">Ready to Get Started?</h3>
          <p className="text-slate-400 mb-8 max-w-xl mx-auto">
            Deploy your own secure, transparent election in minutes. Powered by Polygon Amoy testnet for testing.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/admin/register"
              className="inline-flex items-center justify-center px-6 py-3 rounded-lg bg-cyan-500 text-white font-semibold hover:bg-cyan-600 transition-colors"
            >
              Create Admin Account
            </Link>
            <a
              href="https://faucet.polygon.technology/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center px-6 py-3 rounded-lg bg-slate-700 text-white font-semibold hover:bg-slate-600 transition-colors"
            >
             	Get Test MATIC
            </a>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2">
              <Vote className="w-6 h-6 text-cyan-500" />
              <span className="text-white font-semibold">Blockchain Voting</span>
            </div>
            <p className="text-slate-500 text-sm">
              Final Year Project - Polygon-Based Voting System
            </p>
            <div className="flex items-center gap-4 text-slate-500">
              <span className="text-sm">Powered by Polygon Amoy</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="bg-slate-800/50 rounded-xl p-6 border border-slate-700 hover:border-cyan-500/50 transition-colors group">
      <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-cyan-500/20 to-blue-500/20 flex items-center justify-center text-cyan-400 mb-4 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
      <p className="text-slate-400">{description}</p>
    </div>
  );
}

function Step({ number, title, description }: { number: string; title: string; description: string }) {
  return (
    <div className="text-center">
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-xl mx-auto mb-4">
        {number}
      </div>
      <h4 className="text-lg font-semibold text-white mb-2">{title}</h4>
      <p className="text-slate-400 text-sm">{description}</p>
    </div>
  );
}
