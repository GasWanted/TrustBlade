import Link from "next/link";
import { Search, ShieldCheck, Zap, BarChart3, Chrome, ArrowRight, CheckCircle } from "lucide-react";
import SearchBar from "@/components/SearchBar";
import { GRADE_COLORS } from "@/lib/theme";

export default function Home() {
  return (
    <main className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-lg border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-slate-900">
            TrustBlade
          </Link>
          <div className="flex items-center gap-6">
            <a href="#features" className="text-slate-600 hover:text-slate-900 transition-colors text-sm font-medium hidden sm:block">
              Features
            </a>
            <a href="#how-it-works" className="text-slate-600 hover:text-slate-900 transition-colors text-sm font-medium hidden sm:block">
              How it Works
            </a>
            <Link
              href="/feed"
              className="text-slate-600 hover:text-slate-900 transition-colors text-sm font-medium hidden sm:block"
            >
              Feed
            </Link>
            <Link
              href="/leaderboard"
              className="text-slate-600 hover:text-slate-900 transition-colors text-sm font-medium hidden sm:block"
            >
              Leaderboard
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary-100 rounded-full blur-3xl opacity-60" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary-100 rounded-full blur-3xl opacity-60" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-50 border border-primary-100 text-primary-700 text-sm font-medium mb-8">
              <Zap className="w-4 h-4" />
              AI-Powered Credibility Analysis
            </div>

            {/* Headline */}
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-slate-900 mb-6 leading-[1.1] tracking-tight">
              Measure the{" "}
              <span className="text-primary-600">Truth</span>
              <br />
              Behind Every Tweet
            </h1>

            {/* Subheadline */}
            <p className="text-xl text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed">
              Fact-check any tweet in real-time with AI. Get instant credibility scores
              and trust grades for Twitter/X accounts — right from your browser.
            </p>

            {/* Search Bar */}
            <div className="max-w-xl mx-auto mb-12">
              <SearchBar size="large" variant="light" placeholder="Enter any @username to analyze..." />
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-slate-500">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span>Real-time verification</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span>Source transparency</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span>Free to use</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              Why TrustBlade?
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Cut through the noise with AI-powered fact verification that&apos;s transparent,
              accurate, and instant.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="group p-8 rounded-2xl bg-white border border-slate-200 hover:border-primary-200 hover:shadow-xl hover:shadow-primary-100/50 transition-all duration-300">
              <div className="w-14 h-14 rounded-xl bg-primary-100 flex items-center justify-center mb-6 group-hover:bg-primary-600 transition-colors">
                <ShieldCheck className="w-7 h-7 text-primary-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 mb-3">One-Click Fact Checking</h3>
              <p className="text-slate-600 leading-relaxed">
                Click the TrustBlade button on any tweet to instantly fact-check it. No copy-pasting, no switching tabs.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="group p-8 rounded-2xl bg-white border border-slate-200 hover:border-primary-200 hover:shadow-xl hover:shadow-primary-100/50 transition-all duration-300">
              <div className="w-14 h-14 rounded-xl bg-emerald-100 flex items-center justify-center mb-6 group-hover:bg-emerald-600 transition-colors">
                <BarChart3 className="w-7 h-7 text-emerald-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 mb-3">Trust Scores & Grades</h3>
              <p className="text-slate-600 leading-relaxed">
                Every account gets a credibility grade from A+ to F, built from their track record of factual accuracy.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="group p-8 rounded-2xl bg-white border border-slate-200 hover:border-primary-200 hover:shadow-xl hover:shadow-primary-100/50 transition-all duration-300">
              <div className="w-14 h-14 rounded-xl bg-violet-100 flex items-center justify-center mb-6 group-hover:bg-violet-600 transition-colors">
                <Chrome className="w-7 h-7 text-violet-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 mb-3">Browser Extension</h3>
              <p className="text-slate-600 leading-relaxed">
                Trust badges appear directly on Twitter/X as you browse. See credibility rings around profile pictures in real time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24 bg-gradient-to-b from-slate-50 to-white">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              How It Works
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Three simple steps to uncover the truth
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="relative">
              <div className="text-8xl font-bold text-slate-100 absolute -top-6 -left-2">1</div>
              <div className="relative pt-8">
                <div className="w-12 h-12 rounded-full bg-primary-600 flex items-center justify-center mb-6">
                  <Search className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-3">Find a Tweet</h3>
                <p className="text-slate-600 leading-relaxed">
                  Browse Twitter/X normally with the TrustBlade extension installed, or search for any username on our web app.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="relative">
              <div className="text-8xl font-bold text-slate-100 absolute -top-6 -left-2">2</div>
              <div className="relative pt-8">
                <div className="w-12 h-12 rounded-full bg-primary-600 flex items-center justify-center mb-6">
                  <Zap className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-3">AI Verification</h3>
                <p className="text-slate-600 leading-relaxed">
                  Gemini 3.0 extracts factual claims and cross-references them against trusted news sources in seconds.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="relative">
              <div className="text-8xl font-bold text-slate-100 absolute -top-6 -left-2">3</div>
              <div className="relative pt-8">
                <div className="w-12 h-12 rounded-full bg-primary-600 flex items-center justify-center mb-6">
                  <CheckCircle className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-3">Get the Verdict</h3>
                <p className="text-slate-600 leading-relaxed">
                  See clear TRUE / FALSE / MISLEADING verdicts with sources, plus a trust grade for the account.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Grade Examples */}
      <section className="py-24">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              Trust Grades Explained
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Clear, intuitive ratings that tell you exactly where someone stands
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-4">
            {[
              { grade: "A+", label: "Highly Credible" },
              { grade: "A", label: "Very Credible" },
              { grade: "B+", label: "Credible" },
              { grade: "B", label: "Mostly Credible" },
              { grade: "C", label: "Mixed Record" },
              { grade: "D", label: "Low Credibility" },
              { grade: "F", label: "Not Credible" },
            ].map((item) => (
              <div
                key={item.grade}
                className="flex flex-col items-center p-4 rounded-xl bg-white border border-slate-200 min-w-[120px]"
              >
                <div className={`w-12 h-12 rounded-xl ${GRADE_COLORS[item.grade]?.bg || "bg-slate-500"} flex items-center justify-center mb-3`}>
                  <span className="text-lg font-bold text-white">{item.grade}</span>
                </div>
                <span className="text-sm text-slate-600 text-center">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-br from-primary-600 to-primary-700">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Stop Sharing Misinformation
          </h2>
          <p className="text-xl text-primary-100 mb-10 max-w-xl mx-auto leading-relaxed">
            TrustBlade is free and open. Start fact-checking tweets today
            with our Chrome extension or web app.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/feed"
              className="inline-flex items-center gap-2 px-8 py-4 bg-white text-primary-600 font-semibold rounded-xl hover:bg-primary-50 transition-colors shadow-lg"
            >
              Explore the Feed
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-2 px-8 py-4 bg-primary-500 text-white font-semibold rounded-xl hover:bg-primary-400 transition-colors border border-primary-400"
            >
              View Leaderboard
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-slate-900">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <span className="font-bold text-white text-lg">TrustBlade</span>
            <p className="text-sm text-slate-400">
              Bringing clarity to the information age
            </p>
            <div className="flex items-center gap-6 text-sm text-slate-400">
              <Link href="/feed" className="hover:text-white transition-colors">
                Feed
              </Link>
              <Link href="/leaderboard" className="hover:text-white transition-colors">
                Leaderboard
              </Link>
              <a href="#" className="hover:text-white transition-colors">Privacy</a>
              <a href="#" className="hover:text-white transition-colors">Terms</a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
