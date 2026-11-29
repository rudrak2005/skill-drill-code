export const REF_SOLUTIONS_PART1 = {
  "R-01": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; long long w;
    if (!(cin >> n >> w)) return 0;
    long long count = 0;
    for (int i = 0; i < n; ++i) {
        long long x; cin >> x;
        if (x > w) count++;
    }
    cout << count << "\\n";
    return 0;
}`,
  "R-02": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    for (int l = 0, r = n - 1; l < r; ++l, --r) swap(a[l], a[r]);
    for (int i = 0; i < n; ++i) cout << a[i] << (i + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "R-03": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    long long mn = LLONG_MAX, mx = LLONG_MIN;
    for (int i = 0; i < n; ++i) {
        long long w; cin >> w;
        mn = min(mn, w);
        mx = max(mx, w);
    }
    cout << mx << " " << mn << " " << (mx - mn) << "\\n";
    return 0;
}`,
  "R-04": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long amount;
    if (!(cin >> amount)) return 0;
    vector<int> coins = {500, 100, 50, 20, 10, 5, 2, 1};
    long long used = 0;
    for (int c : coins) {
        used += amount / c;
        amount %= c;
    }
    cout << used << "\\n";
    return 0;
}`,
  "R-05": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long d;
    if (!(cin >> d)) return 0;
    long long fine = 0;
    if (d <= 0) fine = 0;
    else if (d <= 5) fine = d * 2;
    else if (d <= 15) fine = 5 * 2 + (d - 5) * 5;
    else fine = 5 * 2 + 10 * 5 + (d - 15) * 10;
    cout << fine << "\\n";
    return 0;
}`,
  "R-06": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s; long long k;
    if (!(cin >> s >> k)) return 0;
    vector<string> states = {"RED", "GREEN", "YELLOW"};
    int idx = 0;
    for (int i = 0; i < 3; ++i) if (states[i] == s) idx = i;
    cout << states[(idx + k) % 3] << "\\n";
    return 0;
}`,
  "R-07": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    unordered_map<long long, int> freq;
    long long bestId = LLONG_MAX; int bestFreq = 0;
    for (int i = 0; i < n; ++i) {
        long long id; cin >> id;
        int f = ++freq[id];
        if (f > bestFreq || (f == bestFreq && id < bestId)) {
            bestFreq = f; bestId = id;
        }
    }
    cout << bestId << " " << bestFreq << "\\n";
    return 0;
}`,
  "R-08": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    if (!(cin >> n)) return 0;
    long long expected = n * (n + 1) / 2, actual = 0;
    for (int i = 0; i < n - 1; ++i) {
        long long x; cin >> x; actual += x;
    }
    cout << (expected - actual) << "\\n";
    return 0;
}`,
  "R-09": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; long long target;
    if (!(cin >> n >> target)) return 0;
    unordered_map<long long, int> seen;
    for (int i = 0; i < n; ++i) {
        long long w; cin >> w;
        if (seen.count(target - w)) {
            cout << seen[target - w] << " " << i << "\\n";
            return 0;
        }
        seen[w] = i;
    }
    cout << "-1\\n";
    return 0;
}`,
  "R-10": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c;
    if (!(cin >> r >> c)) return 0;
    long long total = 0;
    for (int i = 0; i < r * c; ++i) {
        long long x; cin >> x; total += x;
    }
    cout << total << "\\n";
    return 0;
}`,
  "R-11": `#include <bits/stdc++.h>
using namespace std;
struct Node { int val; Node* next; Node(int v) : val(v), next(nullptr) {} };
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    Node *head = nullptr, *tail = nullptr;
    for (int i = 0; i < n; ++i) {
        int v; cin >> v;
        Node* node = new Node(v);
        if (!head) head = tail = node;
        else { tail->next = node; tail = node; }
    }
    Node *prev = nullptr, *cur = head;
    while (cur) { Node* nxt = cur->next; cur->next = prev; prev = cur; cur = nxt; }
    for (Node* p = prev; p; p = p->next) cout << p->val << (p->next ? " " : "\\n");
    return 0;
}`,
  "R-12": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s; if (!(cin >> s)) return 0;
    stack<char> st;
    for (char ch : s) {
        if (ch == '(' || ch == '[' || ch == '{') st.push(ch);
        else {
            if (st.empty()) { cout << "INVALID\\n"; return 0; }
            char top = st.top(); st.pop();
            if ((ch == ')' && top != '(') || (ch == ']' && top != '[') || (ch == '}' && top != '{')) {
                cout << "INVALID\\n"; return 0;
            }
        }
    }
    cout << (st.empty() ? "VALID" : "INVALID") << "\\n";
    return 0;
}`,
  "R-13": `#include <bits/stdc++.h>
using namespace std;
struct TreeNode { int val; TreeNode *left = nullptr, *right = nullptr; };
int height(TreeNode* root) {
    if (!root) return 0;
    return 1 + max(height(root->left), height(root->right));
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    if (n == 0) { cout << "0\\n"; return 0; }
    vector<int> vals(n);
    for (int i = 0; i < n; ++i) cin >> vals[i];
    vector<TreeNode*> nodes(n, nullptr);
    for (int i = 0; i < n; ++i) if (vals[i] != -1) nodes[i] = new TreeNode{vals[i]};
    for (int i = 0; i < n; ++i) if (nodes[i]) {
        if (2 * i + 1 < n) nodes[i]->left = nodes[2 * i + 1];
        if (2 * i + 2 < n) nodes[i]->right = nodes[2 * i + 2];
    }
    cout << height(nodes[0]) << "\\n";
    return 0;
}`,
  "R-14": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; long long target;
    if (!(cin >> n >> target)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int l = 0, r = n - 1, ans = -1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (a[m] == target) { ans = m; break; }
        if (a[m] < target) l = m + 1;
        else r = m - 1;
    }
    cout << ans << "\\n";
    return 0;
}`,
  "R-15": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    long long total = 0;
    for (int i = 0; i < n; ++i) { string w; cin >> w; total += (long long)w.size(); }
    cout << total << "\\n";
    return 0;
}`,
  "R-16": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q; if (!(cin >> q)) return 0;
    queue<string> line;
    while (q--) {
        string cmd; cin >> cmd;
        if (cmd == "ARRIVE") { string name; cin >> name; line.push(name); }
        else if (cmd == "SERVE") {
            if (line.empty()) cout << "EMPTY\\n";
            else { cout << line.front() << "\\n"; line.pop(); }
        }
    }
    return 0;
}`,
  "R-17": `#include <bits/stdc++.h>
using namespace std;
long long fastPow(long long base, long long exp, long long mod) {
    if (exp == 0) return 1 % mod;
    long long half = fastPow(base, exp / 2, mod);
    long long res = (half * half) % mod;
    if (exp % 2 == 1) res = (res * (base % mod)) % mod;
    return res;
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long base, exp, mod = 1000000007LL;
    if (!(cin >> base >> exp)) return 0;
    cout << fastPow(base, exp, mod) << "\\n";
    return 0;
}`,
  "R-18": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    bool ok = true;
    for (int i = 1; i < n; ++i) if (a[i] < a[i - 1]) { ok = false; break; }
    cout << (ok ? "SORTED" : "NOT_SORTED") << "\\n";
    return 0;
}`,
  "C-01": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k; if (!(cin >> n >> k)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long cur = 0, best = LLONG_MIN;
    for (int i = 0; i < n; ++i) {
        cur += a[i];
        if (i >= k) cur -= a[i - k];
        if (i >= k - 1) best = max(best, cur);
    }
    cout << best << "\\n";
    return 0;
}`,
  "C-02": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    unordered_set<string> seen;
    for (int i = 0; i < n; ++i) {
        string id; cin >> id;
        if (!seen.insert(id).second) { cout << "DUPLICATE\\n"; return 0; }
    }
    cout << "UNIQUE\\n";
    return 0;
}`,
  "C-03": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b; if (!(cin >> a >> b)) return 0;
    if (a.size() != b.size()) { cout << "NO\\n"; return 0; }
    array<int, 26> cnt{};
    for (char c : a) cnt[c - 'a']++;
    for (char c : b) cnt[c - 'a']--;
    for (int x : cnt) if (x != 0) { cout << "NO\\n"; return 0; }
    cout << "YES\\n";
    return 0;
}`,
  "C-04": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m; if (!(cin >> n >> m)) return 0;
    vector<long long> a(n), b(m), res;
    for (int i = 0; i < n; ++i) cin >> a[i];
    for (int j = 0; j < m; ++j) cin >> b[j];
    int i = 0, j = 0;
    while (i < n && j < m) res.push_back(a[i] <= b[j] ? a[i++] : b[j++]);
    while (i < n) res.push_back(a[i++]);
    while (j < m) res.push_back(b[j++]);
    for (size_t k = 0; k < res.size(); ++k) cout << res[k] << (k + 1 == res.size() ? "\\n" : " ");
    return 0;
}`,
  "C-05": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string home; int q;
    if (!(cin >> home >> q)) return 0;
    vector<string> backSt, fwdSt;
    string cur = home;
    while (q--) {
        string cmd; cin >> cmd;
        if (cmd == "VISIT") { string url; cin >> url; backSt.push_back(cur); cur = url; fwdSt.clear(); }
        else if (cmd == "BACK") {
            int k; cin >> k;
            while (k-- > 0 && !backSt.empty()) { fwdSt.push_back(cur); cur = backSt.back(); backSt.pop_back(); }
            cout << cur << "\\n";
        } else if (cmd == "FORWARD") {
            int k; cin >> k;
            while (k-- > 0 && !fwdSt.empty()) { backSt.push_back(cur); cur = fwdSt.back(); fwdSt.pop_back(); }
            cout << cur << "\\n";
        }
    }
    return 0;
}`,
  "C-06": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> h(n), ans(n, -1);
    for (int i = 0; i < n; ++i) cin >> h[i];
    stack<long long> st;
    for (int i = n - 1; i >= 0; --i) {
        while (!st.empty() && st.top() <= h[i]) st.pop();
        if (!st.empty()) ans[i] = st.top();
        st.push(h[i]);
    }
    for (int i = 0; i < n; ++i) cout << ans[i] << (i + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "C-07": `#include <bits/stdc++.h>
using namespace std;
struct Node { int val; Node *left = nullptr, *right = nullptr; };
void mirror(Node* root) {
    if (!root) return;
    swap(root->left, root->right);
    mirror(root->left);
    mirror(root->right);
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<int> vals(n); for (int i = 0; i < n; ++i) cin >> vals[i];
    vector<Node*> nodes(n, nullptr);
    for (int i = 0; i < n; ++i) if (vals[i] != -1) nodes[i] = new Node{vals[i]};
    for (int i = 0; i < n; ++i) if (nodes[i]) {
        if (2 * i + 1 < n) nodes[i]->left = nodes[2 * i + 1];
        if (2 * i + 2 < n) nodes[i]->right = nodes[2 * i + 2];
    }
    mirror(nodes[0]);
    queue<Node*> q; q.push(nodes[0]);
    vector<int> out;
    while (!q.empty()) {
        Node* u = q.front(); q.pop();
        if (!u) continue;
        out.push_back(u->val);
        q.push(u->left); q.push(u->right);
    }
    for (size_t i = 0; i < out.size(); ++i) cout << out[i] << (i + 1 == out.size() ? "\\n" : " ");
    return 0;
}`,
  "C-08": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<int> vals(n); for (int i = 0; i < n; ++i) cin >> vals[i];
    queue<int> q; if (n > 0 && vals[0] != -1) q.push(0);
    while (!q.empty()) {
        int sz = (int)q.size();
        for (int i = 0; i < sz; ++i) {
            int idx = q.front(); q.pop();
            cout << vals[idx] << (i + 1 == sz ? "\\n" : " ");
            if (2 * idx + 1 < n && vals[2 * idx + 1] != -1) q.push(2 * idx + 1);
            if (2 * idx + 2 < n && vals[2 * idx + 2] != -1) q.push(2 * idx + 2);
        }
    }
    return 0;
}`,
  "C-09": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<int> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    int l = 0, r = n - 1, ans = -1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (a[m] == 1) { ans = m; r = m - 1; }
        else l = m + 1;
    }
    cout << ans << "\\n";
    return 0;
}`,
  "C-10": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    int l = 0, r = n - 1;
    while (l < r) {
        int m = l + (r - l) / 2;
        if (a[m] < a[m + 1]) l = m + 1;
        else r = m;
    }
    cout << l << "\\n";
    return 0;
}`,
  "C-11": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k; if (!(cin >> n >> k)) return 0;
    priority_queue<long long, vector<long long>, greater<long long>> pq;
    for (int i = 0; i < n; ++i) {
        long long x; cin >> x;
        pq.push(x);
        if ((int)pq.size() > k) pq.pop();
    }
    cout << pq.top() << "\\n";
    return 0;
}`,
  "C-12": `#include <bits/stdc++.h>
using namespace std;
struct Trie {
    int count = 0;
    array<int, 26> next{};
    Trie() { next.fill(-1); }
};
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q; if (!(cin >> n >> q)) return 0;
    vector<Trie> trie(1);
    for (int i = 0; i < n; ++i) {
        string s; cin >> s;
        int u = 0;
        for (char c : s) {
            int idx = c - 'a';
            if (trie[u].next[idx] == -1) { trie[u].next[idx] = (int)trie.size(); trie.emplace_back(); }
            u = trie[u].next[idx];
            trie[u].count++;
        }
    }
    while (q--) {
        string p; cin >> p;
        int u = 0; bool ok = true;
        for (char c : p) {
            int idx = c - 'a';
            if (trie[u].next[idx] == -1) { ok = false; break; }
            u = trie[u].next[idx];
        }
        cout << (ok ? trie[u].count : 0) << "\\n";
    }
    return 0;
}`,
  "C-13": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c; if (!(cin >> r >> c)) return 0;
    vector<vector<int>> g(r, vector<int>(c));
    for (int i = 0; i < r; ++i) for (int j = 0; j < c; ++j) cin >> g[i][j];
    int islands = 0;
    int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};
    for (int i = 0; i < r; ++i) for (int j = 0; j < c; ++j) if (g[i][j] == 1) {
        islands++;
        queue<pair<int,int>> q; q.push({i, j}); g[i][j] = 0;
        while (!q.empty()) {
            auto [cr, cc] = q.front(); q.pop();
            for (int d = 0; d < 4; ++d) {
                int nr = cr + dr[d], nc = cc + dc[d];
                if (nr >= 0 && nr < r && nc >= 0 && nc < c && g[nr][nc] == 1) {
                    g[nr][nc] = 0; q.push({nr, nc});
                }
            }
        }
    }
    cout << islands << "\\n";
    return 0;
}`,
  "C-14": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m; if (!(cin >> n >> m)) return 0;
    vector<vector<int>> adj(n); vector<int> indeg(n, 0);
    for (int i = 0; i < m; ++i) {
        int u, v; cin >> u >> v;
        adj[u].push_back(v); indeg[v]++;
    }
    queue<int> q;
    for (int i = 0; i < n; ++i) if (indeg[i] == 0) q.push(i);
    int visited = 0;
    while (!q.empty()) {
        int u = q.front(); q.pop(); visited++;
        for (int v : adj[u]) if (--indeg[v] == 0) q.push(v);
    }
    cout << (visited == n ? "POSSIBLE" : "IMPOSSIBLE") << "\\n";
    return 0;
}`,
  "C-15": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    if (n <= 2) { cout << n << "\\n"; return 0; }
    long long a = 1, b = 2;
    for (int i = 3; i <= n; ++i) { long long c = a + b; a = b; b = c; }
    cout << b << "\\n";
    return 0;
}`,
  "C-16": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, target; if (!(cin >> n >> target)) return 0;
    vector<int> coins(n); for (int i = 0; i < n; ++i) cin >> coins[i];
    const long long MOD = 1000000007LL;
    vector<long long> dp(target + 1, 0); dp[0] = 1;
    for (int c : coins) for (int s = c; s <= target; ++s) dp[s] = (dp[s] + dp[s - c]) % MOD;
    cout << dp[target] << "\\n";
    return 0;
}`,
  "C-17": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q; if (!(cin >> n >> q)) return 0;
    vector<long long> pref(n + 1, 0);
    for (int i = 1; i <= n; ++i) { long long x; cin >> x; pref[i] = pref[i - 1] + x; }
    while (q--) {
        int l, r; cin >> l >> r;
        cout << (pref[r + 1] - pref[l]) << "\\n";
    }
    return 0;
}`,
  "C-18": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<string> s(n); for (int i = 0; i < n; ++i) cin >> s[i];
    string pref = s[0];
    for (int i = 1; i < n; ++i) {
        size_t j = 0;
        while (j < pref.size() && j < s[i].size() && pref[j] == s[i][j]) j++;
        pref.resize(j);
    }
    cout << (pref.empty() ? "NONE" : pref) << "\\n";
    return 0;
}`,
  "C-19": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<pair<long long, long long>> iv(n);
    for (int i = 0; i < n; ++i) cin >> iv[i].first >> iv[i].second;
    sort(iv.begin(), iv.end());
    priority_queue<long long, vector<long long>, greater<long long>> pq;
    for (auto &[s, e] : iv) {
        if (!pq.empty() && pq.top() <= s) pq.pop();
        pq.push(e);
    }
    cout << pq.size() << "\\n";
    return 0;
}`,
  "C-20": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    unsigned long long x; if (!(cin >> x)) return 0;
    int bits = 0;
    while (x) { x &= (x - 1); bits++; }
    cout << bits << "\\n";
    return 0;
}`,
  "E-01": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    unordered_map<long long, int> last;
    int l = 0, best = 0;
    for (int r = 0; r < n; ++r) {
        if (last.count(a[r]) && last[a[r]] >= l) l = last[a[r]] + 1;
        last[a[r]] = r;
        best = max(best, r - l + 1);
    }
    cout << best << "\\n";
    return 0;
}`,
  "E-02": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> h(n); for (int i = 0; i < n; ++i) cin >> h[i];
    int l = 0, r = n - 1; long long best = 0;
    while (l < r) {
        best = max(best, min(h[l], h[r]) * (r - l));
        if (h[l] < h[r]) l++; else r--;
    }
    cout << best << "\\n";
    return 0;
}`,
  "E-03": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; long long target; if (!(cin >> n >> target)) return 0;
    vector<long long> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    sort(a.begin(), a.end());
    long long count = 0;
    for (int i = 0; i < n - 2; ++i) {
        if (i > 0 && a[i] == a[i - 1]) continue;
        int l = i + 1, r = n - 1;
        while (l < r) {
            long long sum = a[i] + a[l] + a[r];
            if (sum == target) {
                count++;
                while (l < r && a[l] == a[l + 1]) l++;
                while (l < r && a[r] == a[r - 1]) r--;
                l++; r--;
            } else if (sum < target) l++; else r--;
        }
    }
    cout << count << "\\n";
    return 0;
}`,
  "E-04": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; long long k; if (!(cin >> n >> k)) return 0;
    vector<long long> a(n); for (int i = 0; i < n; ++i) cin >> a[i];
    k %= n;
    reverse(a.begin(), a.end());
    reverse(a.begin(), a.begin() + k);
    reverse(a.begin() + k, a.end());
    for (int i = 0; i < n; ++i) cout << a[i] << (i + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "E-05": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> a(n), res(n, 1);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long pref = 1, suff = 1;
    for (int i = 0; i < n; ++i) { res[i] *= pref; pref *= a[i]; }
    for (int i = n - 1; i >= 0; --i) { res[i] *= suff; suff *= a[i]; }
    for (int i = 0; i < n; ++i) cout << res[i] << (i + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "E-06": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int cap, q; if (!(cin >> cap >> q)) return 0;
    list<pair<int, int>> lru;
    unordered_map<int, list<pair<int, int>>::iterator> mp;
    while (q--) {
        string op; cin >> op;
        if (op == "PUT") {
            int k, v; cin >> k >> v;
            if (mp.count(k)) { lru.erase(mp[k]); }
            else if ((int)lru.size() == cap) { mp.erase(lru.back().first); lru.pop_back(); }
            lru.push_front({k, v}); mp[k] = lru.begin();
        } else if (op == "GET") {
            int k; cin >> k;
            if (!mp.count(k)) cout << "-1\\n";
            else { lru.splice(lru.begin(), lru, mp[k]); cout << mp[k]->second << "\\n"; }
        }
    }
    return 0;
}`,
  "E-07": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k; if (!(cin >> n >> k)) return 0;
    vector<int> vals(n); for (int i = 0; i < n; ++i) cin >> vals[i];
    stack<int> st; int cur = 0;
    while (!st.empty() || (cur < n && vals[cur] != -1)) {
        while (cur < n && vals[cur] != -1) { st.push(cur); cur = 2 * cur + 1; }
        cur = st.top(); st.pop();
        if (--k == 0) { cout << vals[cur] << "\\n"; return 0; }
        cur = 2 * cur + 2;
    }
    return 0;
}`,
  "E-08": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<int> vals(n); for (int i = 0; i < n; ++i) cin >> vals[i];
    queue<int> q; if (n > 0 && vals[0] != -1) q.push(0);
    bool leftToRight = true;
    while (!q.empty()) {
        int sz = (int)q.size(); vector<int> level(sz);
        for (int i = 0; i < sz; ++i) {
            int idx = q.front(); q.pop();
            level[leftToRight ? i : sz - 1 - i] = vals[idx];
            if (2 * idx + 1 < n && vals[2 * idx + 1] != -1) q.push(2 * idx + 1);
            if (2 * idx + 2 < n && vals[2 * idx + 2] != -1) q.push(2 * idx + 2);
        }
        for (int i = 0; i < sz; ++i) cout << level[i] << (i + 1 == sz ? "\\n" : " ");
        leftToRight = !leftToRight;
    }
    return 0;
}`,
  "E-09": `#include <bits/stdc++.h>
using namespace std;
struct DSU {
    vector<int> p;
    DSU(int n) : p(n, -1) {}
    int find(int x) { return p[x] < 0 ? x : p[x] = find(p[x]); }
    bool unite(int a, int b) {
        a = find(a); b = find(b);
        if (a == b) return false;
        if (p[a] > p[b]) swap(a, b);
        p[a] += p[b]; p[b] = a; return true;
    }
};
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c, q; if (!(cin >> r >> c >> q)) return 0;
    DSU dsu(r * c); vector<int> active(r * c, 0); int count = 0;
    int dr[4] = {-1, 1, 0, 0}, dc[4] = {0, 0, -1, 1};
    while (q--) {
        int cr, cc; cin >> cr >> cc;
        int id = cr * c + cc;
        if (!active[id]) {
            active[id] = 1; count++;
            for (int d = 0; d < 4; ++d) {
                int nr = cr + dr[d], nc = cc + dc[d];
                if (nr >= 0 && nr < r && nc >= 0 && nc < c && active[nr * c + nc]) {
                    if (dsu.unite(id, nr * c + nc)) count--;
                }
            }
        }
        cout << count << "\\n";
    }
    return 0;
}`,
  "E-10": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m; if (!(cin >> n >> m)) return 0;
    vector<vector<int>> adj(n); vector<int> indeg(n, 0);
    for (int i = 0; i < m; ++i) { int u, v; cin >> u >> v; adj[u].push_back(v); indeg[v]++; }
    queue<int> q;
    for (int i = 0; i < n; ++i) if (indeg[i] == 0) q.push(i);
    vector<int> order;
    while (!q.empty()) {
        int u = q.front(); q.pop(); order.push_back(u);
        for (int v : adj[u]) if (--indeg[v] == 0) q.push(v);
    }
    if ((int)order.size() != n) cout << "CYCLE\\n";
    else for (int i = 0; i < n; ++i) cout << order[i] << (i + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "E-11": `#include <bits/stdc++.h>
using namespace std;
struct Node { int val; vector<Node*> neighbors; Node(int v) : val(v) {} };
Node* cloneGraph(Node* node, unordered_map<Node*, Node*>& mp) {
    if (!node) return nullptr;
    if (mp.count(node)) return mp[node];
    Node* copy = new Node(node->val);
    mp[node] = copy;
    for (Node* nb : node->neighbors) copy->neighbors.push_back(cloneGraph(nb, mp));
    return copy;
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m; if (!(cin >> n >> m)) return 0;
    vector<Node*> nodes(n);
    for (int i = 0; i < n; ++i) nodes[i] = new Node(i);
    for (int i = 0; i < m; ++i) {
        int u, v; cin >> u >> v;
        nodes[u]->neighbors.push_back(nodes[v]);
        nodes[v]->neighbors.push_back(nodes[u]);
    }
    unordered_map<Node*, Node*> mp;
    Node* cloned = n > 0 ? cloneGraph(nodes[0], mp) : nullptr;
    cout << (cloned ? (int)mp.size() : 0) << "\\n";
    return 0;
}`,
  "E-12": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, amount; if (!(cin >> n >> amount)) return 0;
    vector<int> coins(n); for (int i = 0; i < n; ++i) cin >> coins[i];
    const int INF = 1e9;
    vector<int> dp(amount + 1, INF); dp[0] = 0;
    for (int c : coins) for (int s = c; s <= amount; ++s) dp[s] = min(dp[s], dp[s - c] + 1);
    cout << (dp[amount] >= INF ? -1 : dp[amount]) << "\\n";
    return 0;
}`,
  "E-13": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<long long> tails;
    for (int i = 0; i < n; ++i) {
        long long x; cin >> x;
        auto it = lower_bound(tails.begin(), tails.end(), x);
        if (it == tails.end()) tails.push_back(x);
        else *it = x;
    }
    cout << tails.size() << "\\n";
    return 0;
}`,
  "E-14": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<int> a(n); int sum = 0;
    for (int i = 0; i < n; ++i) { cin >> a[i]; sum += a[i]; }
    if (sum % 2 != 0) { cout << "NO\\n"; return 0; }
    int target = sum / 2;
    vector<char> dp(target + 1, 0); dp[0] = 1;
    for (int x : a) for (int s = target; s >= x; --s) dp[s] |= dp[s - x];
    cout << (dp[target] ? "YES" : "NO") << "\\n";
    return 0;
}`,
  "E-15": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s; int m; if (!(cin >> s >> m)) return 0;
    unordered_set<string> dict;
    for (int i = 0; i < m; ++i) { string w; cin >> w; dict.insert(w); }
    int n = (int)s.size();
    vector<char> dp(n + 1, 0); dp[0] = 1;
    for (int i = 1; i <= n; ++i) {
        for (int j = 0; j < i; ++j) {
            if (dp[j] && dict.count(s.substr(j, i - j))) { dp[i] = 1; break; }
        }
    }
    cout << (dp[n] ? "YES" : "NO") << "\\n";
    return 0;
}`,
  "E-16": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s; if (!(cin >> s)) return 0;
    int n = (int)s.size();
    const long long MOD = 1000000007LL;
    vector<long long> dp(n + 1, 0); dp[0] = 1;
    for (int i = 1; i <= n; ++i) {
        if (s[i - 1] != '0') dp[i] = (dp[i] + dp[i - 1]) % MOD;
        if (i >= 2) {
            int two = (s[i - 2] - '0') * 10 + (s[i - 1] - '0');
            if (two >= 10 && two <= 26) dp[i] = (dp[i] + dp[i - 2]) % MOD;
        }
    }
    cout << dp[n] << "\\n";
    return 0;
}`,
  "E-17": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; long long h; if (!(cin >> n >> h)) return 0;
    vector<long long> piles(n); long long mx = 1;
    for (int i = 0; i < n; ++i) { cin >> piles[i]; mx = max(mx, piles[i]); }
    long long l = 1, r = mx, ans = mx;
    while (l <= r) {
        long long m = l + (r - l) / 2, hours = 0;
        for (long long p : piles) hours += (p + m - 1) / m;
        if (hours <= h) { ans = m; r = m - 1; }
        else l = m + 1;
    }
    cout << ans << "\\n";
    return 0;
}`,
  "E-18": `#include <bits/stdc++.h>
using namespace std;
struct Node { int val; Node *left = nullptr, *right = nullptr; };
bool same(Node* a, Node* b) {
    if (!a && !b) return true;
    if (!a || !b || a->val != b->val) return false;
    return same(a->left, b->left) && same(a->right, b->right);
}
bool isSubtree(Node* s, Node* t) {
    if (!t) return true;
    if (!s) return false;
    return same(s, t) || isSubtree(s->left, t) || isSubtree(s->right, t);
}
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    auto readTree = [&]() -> Node* {
        int n; if (!(cin >> n) || n == 0) return nullptr;
        vector<int> v(n); for (int i = 0; i < n; ++i) cin >> v[i];
        vector<Node*> nodes(n, nullptr);
        for (int i = 0; i < n; ++i) if (v[i] != -1) nodes[i] = new Node{v[i]};
        for (int i = 0; i < n; ++i) if (nodes[i]) {
            if (2 * i + 1 < n) nodes[i]->left = nodes[2 * i + 1];
            if (2 * i + 2 < n) nodes[i]->right = nodes[2 * i + 2];
        }
        return nodes[0];
    };
    Node* s = readTree(); Node* t = readTree();
    cout << (isSubtree(s, t) ? "YES" : "NO") << "\\n";
    return 0;
}`,
  "E-19": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k; if (!(cin >> n >> k)) return 0;
    unordered_map<string, int> freq;
    for (int i = 0; i < n; ++i) { string w; cin >> w; freq[w]++; }
    vector<pair<string, int>> items(freq.begin(), freq.end());
    sort(items.begin(), items.end(), [](const auto& a, const auto& b) {
        return a.second != b.second ? a.second > b.second : a.first < b.first;
    });
    for (int i = 0; i < min(k, (int)items.size()); ++i) cout << items[i].first << "\\n";
    return 0;
}`,
  "E-20": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<vector<int>> mat(n, vector<int>(n));
    for (int i = 0; i < n; ++i) for (int j = 0; j < n; ++j) cin >> mat[i][j];
    for (int i = 0; i < n; ++i) for (int j = i + 1; j < n; ++j) swap(mat[i][j], mat[j][i]);
    for (int i = 0; i < n; ++i) reverse(mat[i].begin(), mat[i].end());
    for (int i = 0; i < n; ++i) for (int j = 0; j < n; ++j) cout << mat[i][j] << (j + 1 == n ? "\\n" : " ");
    return 0;
}`,
  "E-21": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c; if (!(cin >> r >> c)) return 0;
    vector<vector<int>> m(r, vector<int>(c));
    for (int i = 0; i < r; ++i) for (int j = 0; j < c; ++j) cin >> m[i][j];
    int top = 0, bot = r - 1, left = 0, right = c - 1;
    vector<int> res;
    while (top <= bot && left <= right) {
        for (int j = left; j <= right; ++j) res.push_back(m[top][j]); top++;
        for (int i = top; i <= bot; ++i) res.push_back(m[i][right]); right--;
        if (top <= bot) { for (int j = right; j >= left; --j) res.push_back(m[bot][j]); bot--; }
        if (left <= right) { for (int i = bot; i >= top; --i) res.push_back(m[i][left]); left++; }
    }
    for (size_t i = 0; i < res.size(); ++i) cout << res[i] << (i + 1 == res.size() ? "\\n" : " ");
    return 0;
}`,
  "E-22": `#include <bits/stdc++.h>
using namespace std;
int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n; if (!(cin >> n)) return 0;
    vector<int> v(n); for (int i = 0; i < n; ++i) cin >> v[i];
    queue<int> q; if (n > 0 && v[0] != -1) q.push(0);
    vector<int> ans;
    while (!q.empty()) {
        int sz = (int)q.size();
        for (int i = 0; i < sz; ++i) {
            int idx = q.front(); q.pop();
            if (i == sz - 1) ans.push_back(v[idx]);
            if (2 * idx + 1 < n && v[2 * idx + 1] != -1) q.push(2 * idx + 1);
            if (2 * idx + 2 < n && v[2 * idx + 2] != -1) q.push(2 * idx + 2);
        }
    }
    for (size_t i = 0; i < ans.size(); ++i) cout << ans[i] << (i + 1 == ans.size() ? "\\n" : " ");
    return 0;
}`,
};
