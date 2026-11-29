export const REF_SOLUTIONS_PART2 = {
  "A-01": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k; if (!(cin >> n >> k)) return 0;
    vector<long long> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    deque<int> dq; vector<long long> ans;
    for (int i = 0; i < n; ++i) {
        while (!dq.empty() && dq.front() <= i - k) dq.pop_front();
        while (!dq.empty() && a[dq.back()] <= a[i]) dq.pop_back();
        dq.push_back(i);
        if (i >= k - 1) ans.push_back(a[dq.front()]);
    }
    for (size_t i = 0; i < ans.size(); ++i) cout << ans[i] << (i + 1 == ans.size() ? "\\n" : " ");
    return 0;
}`,
  "A-02": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q; if (!(cin >> q)) return 0;
    priority_queue<long long> lo;
    priority_queue<long long, vector<long long>, greater<long long>> hi;
    cout << fixed << setprecision(1);
    while (q--) {
        string cmd; cin >> cmd;
        if (cmd == "ADD") {
            long long x; cin >> x;
            lo.push(x); hi.push(lo.top()); lo.pop();
            if (lo.size() < hi.size()) { lo.push(hi.top()); hi.pop(); }
        } else if (cmd == "MEDIAN") {
            if (lo.size() > hi.size()) cout << (double)lo.top() << "\\n";
            else cout << (lo.top() + hi.top()) / 2.0 << "\\n";
        }
    }
    return 0;
}`,
  "A-03": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int k; if (!(cin >> k)) return 0;
    vector<vector<long long>> lists(k);
    priority_queue<tuple<long long, int, int>, vector<tuple<long long, int, int>>, greater<>> pq;
    for (int i = 0; i < k; ++i) {
        int m; cin >> m; lists[i].resize(m);
        for (int j = 0; j < m; ++j) cin >> lists[i][j];
        if (m > 0) pq.emplace(lists[i][0], i, 0);
    }
    vector<long long> res;
    while (!pq.empty()) {
        auto [val, li, idx] = pq.top(); pq.pop();
        res.push_back(val);
        if (idx + 1 < (int)lists[li].size()) pq.emplace(lists[li][idx + 1], li, idx + 1);
    }
    for (size_t i = 0; i < res.size(); ++i) cout << res[i] << (i + 1 == res.size() ? "\\n" : " ");
    return 0;
}`,
  "A-04": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> h(n); for (int i = 0; i < n; ++i) cin >> h[i];
    int l = 0, r = n - 1; long long lmax = 0, rmax = 0, water = 0;
    while (l < r) {
        if (h[l] <= h[r]) { lmax = max(lmax, h[l]); water += lmax - h[l]; l++; }
        else { rmax = max(rmax, h[r]); water += rmax - h[r]; r--; }
    }
    cout << water << "\\n";
    return 0;
}`,
  "A-05": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b; if (!(cin >> a >> b)) return 0;
    int n = (int)a.size(), m = (int)b.size();
    vector<int> dp(m + 1); iota(dp.begin(), dp.end(), 0);
    for (int i = 1; i <= n; ++i) {
        int prev = dp[0]; dp[0] = i;
        for (int j = 1; j <= m; ++j) {
            int cur = dp[j];
            if (a[i - 1] == b[j - 1]) dp[j] = prev;
            else dp[j] = 1 + min({prev, dp[j], dp[j - 1]});
            prev = cur;
        }
    }
    cout << dp[m] << "\\n";
    return 0;
}`,
  "A-06": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s, p; if (!(cin >> s >> p)) return 0;
    int n = (int)s.size(), m = (int)p.size();
    vector<vector<char>> dp(n + 1, vector<char>(m + 1, 0));
    dp[0][0] = 1;
    for (int j = 2; j <= m; ++j) if (p[j - 1] == '*') dp[0][j] = dp[0][j - 2];
    for (int i = 1; i <= n; ++i) {
        for (int j = 1; j <= m; ++j) {
            if (p[j - 1] == '.' || p[j - 1] == s[i - 1]) dp[i][j] = dp[i - 1][j - 1];
            else if (p[j - 1] == '*') {
                dp[i][j] = dp[i][j - 2];
                if (p[j - 2] == '.' || p[j - 2] == s[i - 1]) dp[i][j] |= dp[i - 1][j];
            }
        }
    }
    cout << (dp[n][m] ? "MATCH" : "NO_MATCH") << "\\n";
    return 0;
}`,
  "A-07": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string beginW, endW; int n;
    if (!(cin >> beginW >> endW >> n)) return 0;
    unordered_set<string> dict;
    for (int i = 0; i < n; ++i) { string w; cin >> w; dict.insert(w); }
    if (!dict.count(endW)) { cout << "0\\n"; return 0; }
    queue<pair<string, int>> q; q.push({beginW, 1});
    unordered_set<string> vis{beginW};
    while (!q.empty()) {
        auto [w, d] = q.front(); q.pop();
        if (w == endW) { cout << d << "\\n"; return 0; }
        for (size_t i = 0; i < w.size(); ++i) {
            char orig = w[i];
            for (char c = 'a'; c <= 'z'; ++c) {
                w[i] = c;
                if (dict.count(w) && vis.insert(w).second) q.push({w, d + 1});
            }
            w[i] = orig;
        }
    }
    cout << "0\\n";
    return 0;
}`,
  "A-08": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<string> words(n); for (int i = 0; i < n; ++i) cin >> words[i];
    unordered_map<char, unordered_set<char>> adj;
    unordered_map<char, int> indeg;
    for (auto &w : words) for (char c : w) indeg[c];
    for (int i = 0; i + 1 < n; ++i) {
        const string &a = words[i], &b = words[i + 1];
        size_t len = min(a.size(), b.size()), j = 0;
        while (j < len && a[j] == b[j]) j++;
        if (j == len && a.size() > b.size()) { cout << "INVALID\\n"; return 0; }
        if (j < len && adj[a[j]].insert(b[j]).second) indeg[b[j]]++;
    }
    queue<char> q;
    for (auto &[c, d] : indeg) if (d == 0) q.push(c);
    string order;
    while (!q.empty()) {
        char u = q.front(); q.pop(); order.push_back(u);
        for (char v : adj[u]) if (--indeg[v] == 0) q.push(v);
    }
    cout << (order.size() == indeg.size() ? order : "INVALID") << "\\n";
    return 0;
}`,
  "A-09": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s, t; if (!(cin >> s >> t)) return 0;
    array<int, 256> need{}; int required = 0;
    for (unsigned char c : t) if (need[c]++ == 0) required++;
    int l = 0, formed = 0, bestLen = INT_MAX, bestL = 0;
    array<int, 256> win{};
    for (int r = 0; r < (int)s.size(); ++r) {
        unsigned char c = s[r];
        if (++win[c] == need[c]) formed++;
        while (formed == required) {
            if (r - l + 1 < bestLen) { bestLen = r - l + 1; bestL = l; }
            unsigned char lc = s[l++];
            if (win[lc]-- == need[lc]) formed--;
        }
    }
    cout << (bestLen == INT_MAX ? "NONE" : s.substr(bestL, bestLen)) << "\\n";
    return 0;
}`,
  "A-10": `#include <bits/stdc++.h>
using namespace std;
struct Node { int val; Node *left = nullptr, *right = nullptr; };
long long ans = LLONG_MIN;
long long dfs(Node* u) {
    if (!u) return 0;
    long long l = max(0LL, dfs(u->left)), r = max(0LL, dfs(u->right));
    ans = max(ans, u->val + l + r);
    return u->val + max(l, r);
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<int> v(n); for (int i = 0; i < n; ++i) cin >> v[i];
    vector<Node*> nodes(n, nullptr);
    for (int i = 0; i < n; ++i) if (v[i] != -1) nodes[i] = new Node{v[i]};
    for (int i = 0; i < n; ++i) if (nodes[i]) {
        if (2 * i + 1 < n) nodes[i]->left = nodes[2 * i + 1];
        if (2 * i + 2 < n) nodes[i]->right = nodes[2 * i + 2];
    }
    dfs(nodes[0]);
    cout << ans << "\\n";
    return 0;
}`,
  "A-11": `#include <bits/stdc++.h>
using namespace std;
struct Node { int val; Node *left = nullptr, *right = nullptr; };
void serialize(Node* u, vector<string>& out) {
    if (!u) { out.push_back("#"); return; }
    out.push_back(to_string(u->val));
    serialize(u->left, out); serialize(u->right, out);
}
Node* deserialize(const vector<string>& tokens, int& idx) {
    if (idx >= (int)tokens.size() || tokens[idx] == "#") { idx++; return nullptr; }
    Node* node = new Node{stoi(tokens[idx++])};
    node->left = deserialize(tokens, idx);
    node->right = deserialize(tokens, idx);
    return node;
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<string> tokens(n); for (int i = 0; i < n; ++i) cin >> tokens[i];
    int idx = 0; Node* root = deserialize(tokens, idx);
    vector<string> out; serialize(root, out);
    for (size_t i = 0; i < out.size(); ++i) cout << out[i] << (i + 1 == out.size() ? "\\n" : " ");
    return 0;
}`,
  "A-12": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    unordered_set<long long> s; s.reserve(n * 2);
    for (int i = 0; i < n; ++i) { long long x; cin >> x; s.insert(x); }
    int best = 0;
    for (long long x : s) {
        if (!s.count(x - 1)) {
            int cur = 1;
            while (s.count(x + cur)) cur++;
            best = max(best, cur);
        }
    }
    cout << best << "\\n";
    return 0;
}`,
  "A-13": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k; if (!(cin >> n >> k)) return 0;
    vector<int> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    for (int i = 0; i + k <= n; i += k) reverse(a.begin() + i, a.begin() + i + k);
    for (int i = 0; i < n; ++i) cout << a[i] << (i + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "A-14": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int cap, q; if (!(cin >> cap >> q)) return 0;
    int minFreq = 0;
    unordered_map<int, pair<int, int>> kv;
    unordered_map<int, list<int>> freqLists;
    unordered_map<int, list<int>::iterator> pos;
    auto touch = [&](int k) {
        int f = kv[k].second++;
        freqLists[f].erase(pos[k]);
        if (freqLists[f].empty() && minFreq == f) minFreq++;
        freqLists[f + 1].push_front(k);
        pos[k] = freqLists[f + 1].begin();
    };
    while (q--) {
        string op; cin >> op;
        if (op == "GET") {
            int k; cin >> k;
            if (!kv.count(k)) cout << "-1\\n";
            else { touch(k); cout << kv[k].first << "\\n"; }
        } else if (op == "PUT") {
            int k, v; cin >> k >> v;
            if (cap == 0) continue;
            if (kv.count(k)) { kv[k].first = v; touch(k); }
            else {
                if ((int)kv.size() == cap) {
                    int evict = freqLists[minFreq].back();
                    freqLists[minFreq].pop_back();
                    kv.erase(evict); pos.erase(evict);
                }
                kv[k] = {v, 1}; minFreq = 1;
                freqLists[1].push_front(k); pos[k] = freqLists[1].begin();
            }
        }
    }
    return 0;
}`,
  "A-15": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s, t; if (!(cin >> s >> t)) return 0;
    const long long MOD = 1000000007LL;
    int n = (int)s.size(), m = (int)t.size();
    vector<long long> dp(m + 1, 0); dp[0] = 1;
    for (int i = 1; i <= n; ++i)
        for (int j = m; j >= 1; --j)
            if (s[i - 1] == t[j - 1]) dp[j] = (dp[j] + dp[j - 1]) % MOD;
    cout << dp[m] << "\\n";
    return 0;
}`,
  "A-16": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, src; if (!(cin >> n >> m >> src)) return 0;
    vector<vector<pair<int, long long>>> adj(n);
    for (int i = 0; i < m; ++i) { int u, v; long long w; cin >> u >> v >> w; adj[u].push_back({v, w}); }
    const long long INF = 4e18;
    vector<long long> dist(n, INF); dist[src] = 0;
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> pq;
    pq.push({0, src});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto &[v, w] : adj[u]) if (d + w < dist[v]) { dist[v] = d + w; pq.push({dist[v], v}); }
    }
    for (int i = 0; i < n; ++i) cout << (dist[i] >= INF ? -1 : dist[i]) << (i + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "Q-01": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q; if (!(cin >> n >> q)) return 0;
    vector<long long> seg(2 * n, 0);
    for (int i = 0; i < n; ++i) cin >> seg[n + i];
    for (int i = n - 1; i > 0; --i) seg[i] = seg[2 * i] + seg[2 * i + 1];
    while (q--) {
        int type; cin >> type;
        if (type == 1) {
            int idx; long long val; cin >> idx >> val;
            for (seg[idx += n] = val; idx > 1; idx >>= 1) seg[idx >> 1] = seg[idx] + seg[idx ^ 1];
        } else {
            int l, r; cin >> l >> r; long long res = 0;
            for (l += n, r += n + 1; l < r; l >>= 1, r >>= 1) {
                if (l & 1) res += seg[l++];
                if (r & 1) res += seg[--r];
            }
            cout << res << "\\n";
        }
    }
    return 0;
}`,
  "Q-02": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q; if (!(cin >> n >> q)) return 0;
    vector<long long> bit(n + 1, 0);
    auto add = [&](int i, long long v) { for (++i; i <= n; i += i & -i) bit[i] += v; };
    auto sum = [&](int i) { long long s = 0; for (++i; i > 0; i -= i & -i) s += bit[i]; return s; };
    for (int i = 0; i < n; ++i) { long long x; cin >> x; add(i, x); }
    while (q--) {
        int type; cin >> type;
        if (type == 1) { int i; long long delta; cin >> i >> delta; add(i, delta); }
        else { int l, r; cin >> l >> r; cout << (sum(r) - (l ? sum(l - 1) : 0)) << "\\n"; }
    }
    return 0;
}`,
  "Q-03": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> w(n); for (int i = 0; i < n; ++i) cin >> w[i];
    vector<vector<int>> adj(n);
    for (int i = 0; i < n - 1; ++i) { int u, v; cin >> u >> v; adj[u].push_back(v); adj[v].push_back(u); }
    auto dfs = [&](auto&& self, int u, int p) -> pair<long long, long long> {
        long long take = w[u], skip = 0;
        for (int v : adj[u]) if (v != p) {
            auto [vt, vs] = self(self, v, u);
            take += vs; skip += max(vt, vs);
        }
        return {take, skip};
    };
    auto [t, s] = dfs(dfs, 0, -1);
    cout << max(t, s) << "\\n";
    return 0;
}`,
  "Q-04": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<vector<long long>> cost(n, vector<long long>(n));
    for (int i = 0; i < n; ++i) for (int j = 0; j < n; ++j) cin >> cost[i][j];
    const long long INF = 4e18;
    vector<long long> dp(1 << n, INF); dp[0] = 0;
    for (int mask = 0; mask < (1 << n); ++mask) {
        int i = __builtin_popcount(mask);
        if (i >= n) continue;
        for (int j = 0; j < n; ++j) if (!(mask & (1 << j)))
            dp[mask | (1 << j)] = min(dp[mask | (1 << j)], dp[mask] + cost[i][j]);
    }
    cout << dp[(1 << n) - 1] << "\\n";
    return 0;
}`,
  "Q-05": `#include <bits/stdc++.h>
using namespace std;
long long countUpTo(const string& s, int targetSum) {
    int n = (int)s.size();
    vector<vector<long long>> memo(n + 1, vector<long long>(targetSum + 1, -1));
    auto dfs = [&](auto&& self, int pos, int sum, bool tight) -> long long {
        if (sum > targetSum) return 0;
        if (pos == n) return sum == targetSum;
        if (!tight && memo[pos][sum] != -1) return memo[pos][sum];
        int limit = tight ? (s[pos] - '0') : 9;
        long long res = 0;
        for (int d = 0; d <= limit; ++d) res += self(self, pos + 1, sum + d, tight && d == limit);
        if (!tight) memo[pos][sum] = res;
        return res;
    };
    return dfs(dfs, 0, 0, true);
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string R; int S; if (!(cin >> R >> S)) return 0;
    cout << countUpTo(R, S) << "\\n";
    return 0;
}`,
  "Q-06": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string text, pat; if (!(cin >> text >> pat)) return 0;
    int n = (int)text.size(), m = (int)pat.size();
    vector<int> lps(m, 0);
    for (int i = 1, len = 0; i < m;) {
        if (pat[i] == pat[len]) lps[i++] = ++len;
        else if (len) len = lps[len - 1];
        else lps[i++] = 0;
    }
    vector<int> pos;
    for (int i = 0, j = 0; i < n;) {
        if (text[i] == pat[j]) { i++; j++; }
        if (j == m) { pos.push_back(i - j); j = lps[j - 1]; }
        else if (i < n && text[i] != pat[j]) { if (j) j = lps[j - 1]; else i++; }
    }
    cout << pos.size() << "\\n";
    return 0;
}`,
  "Q-07": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s; if (!(cin >> s)) return 0;
    string t = "^#";
    for (char c : s) { t.push_back(c); t.push_back('#'); }
    t.push_back('$');
    int n = (int)t.size(), c = 0, r = 0, best = 0;
    vector<int> p(n, 0);
    for (int i = 1; i < n - 1; ++i) {
        int mir = 2 * c - i;
        if (i < r) p[i] = min(r - i, p[mir]);
        while (t[i + 1 + p[i]] == t[i - 1 - p[i]]) p[i]++;
        if (i + p[i] > r) { c = i; r = i + p[i]; }
        best = max(best, p[i]);
    }
    cout << best << "\\n";
    return 0;
}`,
  "Q-08": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b; if (!(cin >> a >> b)) return 0;
    const uint64_t BASE = 1315423911ULL;
    auto check = [&](int len) -> bool {
        if (len == 0) return true;
        unordered_set<uint64_t> seen;
        uint64_t h = 0, pw = 1;
        for (int i = 0; i < len; ++i) { h = h * 911382323ULL + a[i]; if (i) pw *= 911382323ULL; }
        seen.insert(h);
        for (int i = len; i < (int)a.size(); ++i) {
            h = (h - a[i - len] * pw) * 911382323ULL + a[i];
            seen.insert(h);
        }
        uint64_t hb = 0;
        for (int i = 0; i < len; ++i) hb = hb * 911382323ULL + b[i];
        if (seen.count(hb)) return true;
        for (int i = len; i < (int)b.size(); ++i) {
            hb = (hb - b[i - len] * pw) * 911382323ULL + b[i];
            if (seen.count(hb)) return true;
        }
        return false;
    };
    int l = 0, r = (int)min(a.size(), b.size()), ans = 0;
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (check(m)) { ans = m; l = m + 1; } else r = m - 1;
    }
    cout << ans << "\\n";
    return 0;
}`,
  "Q-09": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q; if (!(cin >> n >> q)) return 0;
    vector<int> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    int blk = max(1, (int)sqrt(n));
    struct Query { int l, r, idx; };
    vector<Query> qs(q);
    for (int i = 0; i < q; ++i) { cin >> qs[i].l >> qs[i].r; qs[i].idx = i; }
    sort(qs.begin(), qs.end(), [&](const Query& x, const Query& y) {
        if (x.l / blk != y.l / blk) return x.l / blk < y.l / blk;
        return (x.l / blk) & 1 ? x.r < y.r : x.r > y.r;
    });
    vector<int> freq(1000005, 0), ans(q);
    int curL = 0, curR = -1, distinct = 0;
    auto add = [&](int i) { if (freq[a[i]]++ == 0) distinct++; };
    auto rem = [&](int i) { if (--freq[a[i]] == 0) distinct--; };
    for (auto &qu : qs) {
        while (curL > qu.l) add(--curL);
        while (curR < qu.r) add(++curR);
        while (curL < qu.l) rem(curL++);
        while (curR > qu.r) rem(curR--);
        ans[qu.idx] = distinct;
    }
    for (int x : ans) cout << x << "\\n";
    return 0;
}`,
  "Q-10": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q; if (!(cin >> n >> q)) return 0;
    vector<vector<pair<int, int>>> adj(n);
    for (int i = 0; i < n - 1; ++i) { int u, v, w; cin >> u >> v >> w; adj[u].push_back({v, w}); adj[v].push_back({u, w}); }
    const int LOG = 18;
    vector<vector<int>> up(LOG, vector<int>(n, 0)), mx(LOG, vector<int>(n, 0));
    vector<int> depth(n, 0);
    auto dfs = [&](auto&& self, int u, int p) -> void {
        for (auto &[v, w] : adj[u]) if (v != p) {
            depth[v] = depth[u] + 1; up[0][v] = u; mx[0][v] = w;
            self(self, v, u);
        }
    };
    dfs(dfs, 0, -1);
    for (int k = 1; k < LOG; ++k) for (int v = 0; v < n; ++v) {
        up[k][v] = up[k - 1][up[k - 1][v]];
        mx[k][v] = max(mx[k - 1][v], mx[k - 1][up[k - 1][v]]);
    }
    while (q--) {
        int u, v; cin >> u >> v; int res = 0;
        if (depth[u] < depth[v]) swap(u, v);
        int diff = depth[u] - depth[v];
        for (int k = 0; k < LOG; ++k) if (diff & (1 << k)) { res = max(res, mx[k][u]); u = up[k][u]; }
        if (u != v) {
            for (int k = LOG - 1; k >= 0; --k) if (up[k][u] != up[k][v]) {
                res = max({res, mx[k][u], mx[k][v]}); u = up[k][u]; v = up[k][v];
            }
            res = max({res, mx[0][u], mx[0][v]});
        }
        cout << res << "\\n";
    }
    return 0;
}`,
  "Q-11": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k; if (!(cin >> n >> k)) return 0;
    vector<vector<int>> adj(n);
    for (int i = 0; i < n - 1; ++i) { int u, v; cin >> u >> v; adj[u].push_back(v); adj[v].push_back(u); }
    vector<int> sz(n), dead(n, 0); long long ans = 0;
    auto calcSz = [&](auto&& self, int u, int p) -> int {
        sz[u] = 1;
        for (int v : adj[u]) if (v != p && !dead[v]) sz[u] += self(self, v, u);
        return sz[u];
    };
    auto findCent = [&](auto&& self, int u, int p, int tot) -> int {
        for (int v : adj[u]) if (v != p && !dead[v] && sz[v] > tot / 2) return self(self, v, u, tot);
        return u;
    };
    auto collect = [&](auto&& self, int u, int p, int d, vector<int>& dists) -> void {
        if (d > k) return;
        dists.push_back(d);
        for (int v : adj[u]) if (v != p && !dead[v]) self(self, v, u, d + 1, dists);
    };
    auto decomp = [&](auto&& self, int root) -> void {
        int tot = calcSz(calcSz, root, -1);
        int c = findCent(findCent, root, -1, tot);
        dead[c] = 1;
        vector<int> cnt(k + 1, 0); cnt[0] = 1;
        for (int v : adj[c]) if (!dead[v]) {
            vector<int> dists; collect(collect, v, c, 1, dists);
            for (int d : dists) for (int x = 0; x <= k - d; ++x) ans += cnt[x];
            for (int d : dists) cnt[d]++;
        }
        for (int v : adj[c]) if (!dead[v]) self(self, v);
    };
    decomp(decomp, 0);
    cout << ans << "\\n";
    return 0;
}`,
  "Q-12": `#include <bits/stdc++.h>
using namespace std;
const long long MOD = 1000000007LL;
using Mat = array<array<long long, 2>, 2>;
Mat mul(const Mat& a, const Mat& b) {
    Mat c{};
    for (int i = 0; i < 2; ++i) for (int k = 0; k < 2; ++k) for (int j = 0; j < 2; ++j)
        c[i][j] = (c[i][j] + a[i][k] * b[k][j]) % MOD;
    return c;
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n; if (!(cin >> n)) return 0;
    if (n <= 1) { cout << n << "\\n"; return 0; }
    Mat res{{{1, 0}, {0, 1}}}, base{{{1, 1}, {1, 0}}};
    long long e = n - 1;
    while (e > 0) { if (e & 1) res = mul(res, base); base = mul(base, base); e >>= 1; }
    cout << res[0][0] << "\\n";
    return 0;
}`,
  "Q-13": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    long long xr = 0;
    for (int i = 0; i < n; ++i) { long long x; cin >> x; xr ^= x; }
    cout << (xr ? "FIRST" : "SECOND") << "\\n";
    return 0;
}`,
  "Q-14": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<pair<long long, long long>> events;
    for (int i = 0; i < n; ++i) {
        long long l, r, h; cin >> l >> r >> h;
        events.push_back({l, -h}); events.push_back({r, h});
    }
    sort(events.begin(), events.end());
    multiset<long long> heights{0};
    long long prevMax = 0;
    for (auto &[x, h] : events) {
        if (h < 0) heights.insert(-h);
        else heights.erase(heights.find(h));
        long long curMax = *heights.rbegin();
        if (curMax != prevMax) { cout << x << " " << curMax << "\\n"; prevMax = curMax; }
    }
    return 0;
}`,
  "M-01": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int limit; long long window; int q;
    if (!(cin >> limit >> window >> q)) return 0;
    unordered_map<string, deque<long long>> logs;
    while (q--) {
        string user; long long ts; cin >> user >> ts;
        auto &dq = logs[user];
        while (!dq.empty() && dq.front() <= ts - window) dq.pop_front();
        if ((int)dq.size() < limit) { dq.push_back(ts); cout << "ALLOW\\n"; }
        else cout << "BLOCK\\n";
    }
    return 0;
}`,
  "M-02": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q; if (!(cin >> q)) return 0;
    map<uint64_t, string> ring;
    auto h = [](const string& s) { return (uint64_t)std::hash<string>{}(s); };
    while (q--) {
        string cmd, arg; cin >> cmd >> arg;
        if (cmd == "ADD_NODE") ring[h(arg)] = arg;
        else if (cmd == "REMOVE_NODE") ring.erase(h(arg));
        else if (cmd == "ROUTE") {
            if (ring.empty()) { cout << "NONE\\n"; continue; }
            auto it = ring.lower_bound(h(arg));
            if (it == ring.end()) it = ring.begin();
            cout << it->second << "\\n";
        }
    }
    return 0;
}`,
  "M-03": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, k, q; if (!(cin >> m >> k >> q)) return 0;
    vector<uint8_t> bits(m, 0);
    auto idx = [&](const string& s, int seed) {
        uint64_t h = 1469598103934665603ULL ^ (uint64_t)seed * 1099511628211ULL;
        for (unsigned char c : s) { h ^= c; h *= 1099511628211ULL; }
        return (int)(h % m);
    };
    while (q--) {
        string op, s; cin >> op >> s;
        if (op == "ADD") {
            for (int i = 0; i < k; ++i) bits[idx(s, i)] = 1;
        } else {
            bool maybe = true;
            for (int i = 0; i < k; ++i) if (!bits[idx(s, i)]) { maybe = false; break; }
            cout << (maybe ? "MAYBE" : "NO") << "\\n";
        }
    }
    return 0;
}`,
  "M-04": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q; if (!(cin >> q)) return 0;
    set<pair<long long, string>> board;
    unordered_map<string, long long> scores;
    while (q--) {
        string op; cin >> op;
        if (op == "UPSERT") {
            string id; long long sc; cin >> id >> sc;
            if (scores.count(id)) board.erase({-scores[id], id});
            scores[id] = sc; board.insert({-sc, id});
        } else if (op == "TOP") {
            int k; cin >> k;
            auto it = board.begin();
            for (int i = 0; i < k && it != board.end(); ++i, ++it)
                cout << it->second << ":" << -it->first << (i + 1 == k ? "\\n" : " ");
        }
    }
    return 0;
}`,
  "M-05": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q; if (!(cin >> n >> q)) return 0;
    vector<int> p(n, -1); int comps = n;
    auto find = [&](auto&& self, int x) -> int { return p[x] < 0 ? x : self(self, p[x]); };
    vector<pair<int, int>> history;
    while (q--) {
        string op; cin >> op;
        if (op == "UNION") {
            int a, b; cin >> a >> b; a = find(find, a); b = find(find, b);
            if (a != b) {
                if (p[a] > p[b]) swap(a, b);
                history.push_back({b, p[b]}); p[a] += p[b]; p[b] = a; comps--;
            } else history.push_back({-1, 0});
        } else if (op == "ROLLBACK") {
            auto [b, pb] = history.back(); history.pop_back();
            if (b != -1) { int a = p[b]; p[a] -= pb; p[b] = pb; comps++; }
        } else if (op == "COUNT") cout << comps << "\\n";
    }
    return 0;
}`,
  "M-06": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q; if (!(cin >> q)) return 0;
    unordered_map<string, vector<pair<int, long long>>> store;
    int ver = 0;
    while (q--) {
        string op; cin >> op;
        if (op == "SET") { string k; long long v; cin >> k >> v; store[k].push_back({++ver, v}); }
        else if (op == "GET") {
            string k; int t; cin >> k >> t;
            auto &vec = store[k];
            auto it = upper_bound(vec.begin(), vec.end(), make_pair(t, LLONG_MAX));
            if (it == vec.begin()) cout << "NULL\\n";
            else cout << prev(it)->second << "\\n";
        }
    }
    return 0;
}`,
  "M-07": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s; if (!(cin >> s)) return 0;
    int n = (int)s.size();
    vector<int> sa(n), rk(n), tmp(n);
    for (int i = 0; i < n; ++i) { sa[i] = i; rk[i] = s[i]; }
    for (int k = 1; k < n; k <<= 1) {
        auto cmp = [&](int a, int b) {
            if (rk[a] != rk[b]) return rk[a] < rk[b];
            int ra = a + k < n ? rk[a + k] : -1, rb = b + k < n ? rk[b + k] : -1;
            return ra < rb;
        };
        sort(sa.begin(), sa.end(), cmp);
        tmp[sa[0]] = 0;
        for (int i = 1; i < n; ++i) tmp[sa[i]] = tmp[sa[i - 1]] + cmp(sa[i - 1], sa[i]);
        rk = tmp;
    }
    long long ans = (long long)n * (n + 1) / 2;
    for (int i = 0, k = 0; i < n; ++i) {
        if (rk[i] == n - 1) { k = 0; continue; }
        int j = sa[rk[i] + 1];
        while (i + k < n && j + k < n && s[i + k] == s[j + k]) k++;
        ans -= k;
        if (k) k--;
    }
    cout << ans << "\\n";
    return 0;
}`,
  "M-08": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int k; string text; if (!(cin >> k)) return 0;
    vector<string> pats(k); for (int i = 0; i < k; ++i) cin >> pats[i];
    cin >> text;
    struct Node { array<int, 26> nxt{}; int fail = 0; int out = 0; Node() { nxt.fill(-1); } };
    vector<Node> ac(1);
    for (auto &p : pats) {
        int u = 0;
        for (char c : p) {
            int idx = c - 'a';
            if (ac[u].nxt[idx] == -1) { ac[u].nxt[idx] = (int)ac.size(); ac.emplace_back(); }
            u = ac[u].nxt[idx];
        }
        ac[u].out++;
    }
    queue<int> q;
    for (int c = 0; c < 26; ++c) {
        if (ac[0].nxt[c] != -1) q.push(ac[0].nxt[c]);
        else ac[0].nxt[c] = 0;
    }
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int c = 0; c < 26; ++c) {
            int v = ac[u].nxt[c];
            if (v != -1) { ac[v].fail = ac[ac[u].fail].nxt[c]; ac[v].out += ac[ac[v].fail].out; q.push(v); }
            else ac[u].nxt[c] = ac[ac[u].fail].nxt[c];
        }
    }
    long long matches = 0; int u = 0;
    for (char c : text) { u = ac[u].nxt[c - 'a']; matches += ac[u].out; }
    cout << matches << "\\n";
    return 0;
}`,
  "M-09": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q; if (!(cin >> q)) return 0;
    unordered_map<string, pair<long long, long long>> mp;
    priority_queue<pair<long long, string>, vector<pair<long long, string>>, greater<>> pq;
    auto sweep = [&](long long now) {
        while (!pq.empty() && pq.top().first <= now) {
            auto [exp, k] = pq.top(); pq.pop();
            if (mp.count(k) && mp[k].second <= now) mp.erase(k);
        }
    };
    while (q--) {
        string op; cin >> op;
        if (op == "PUT") {
            string k; long long v, ttl, now; cin >> k >> v >> ttl >> now;
            sweep(now); mp[k] = {v, now + ttl}; pq.push({now + ttl, k});
        } else if (op == "GET") {
            string k; long long now; cin >> k >> now;
            sweep(now);
            cout << (mp.count(k) ? mp[k].first : -1) << "\\n";
        }
    }
    return 0;
}`,
  "M-10": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    vector<long long> dp(n, 0);
    for (int i = 0; i < n; ++i) dp[i] = a[i];
    for (int len = 2; len <= n; ++len)
        for (int i = 0; i + len <= n; ++i)
            dp[i] = max(a[i] - dp[i + 1], a[i + len - 1] - dp[i]);
    cout << (dp[0] >= 0 ? "FIRST" : "SECOND") << " " << dp[0] << "\\n";
    return 0;
}`,
};
