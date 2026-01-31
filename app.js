const STAKING_ADDR = "0x368E6e2eb54D0c4F0bdC79381343A92BE3A193dE";
const USDT_ADDR = "0x52D896ff34D797efe460dB898DDa1edE0bfe4a9b";
const CHAIN_ID = 97;

const STAKING_ABI = [
    {"inputs":[],"name":"claim","outputs":[],"stateMutability":"nonpayable","type":"function"},
    {"inputs":[{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"stake","outputs":[],"stateMutability":"nonpayable","type":"function"},
    {"inputs":[],"name":"unstake","outputs":[],"stateMutability":"nonpayable","type":"function"},
    {"inputs":[{"internalType":"address","name":"","type":"address"}],"name":"users","outputs":[{"internalType":"uint256","name":"amount","type":"uint256"},{"internalType":"uint256","name":"lastUpdate","type":"uint256"},{"internalType":"uint256","name":"reward","type":"uint256"}],"stateMutability":"view","type":"function"}
];

const ERC20_ABI = [
    {"inputs":[{"internalType":"address","name":"owner","type":"address"},{"internalType":"address","name":"spender","type":"address"}],"name":"allowance","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
    {"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"approve","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},
    {"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"balanceOf","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},
    {"inputs":[],"name":"decimals","outputs":[{"internalType":"uint8","name":"","type":"uint8"}],"stateMutability":"view","type":"function"}
];

let provider, signer, stakingContract, usdtContract, userAddress;
let isProcessing = false;

async function init() {
    if (typeof window.ethereum === 'undefined') {
        return;
    }
    window.ethereum.on('accountsChanged', () => location.reload());
    window.ethereum.on('chainChanged', () => location.reload());
}

async function checkNetwork() {
    const net = await provider.getNetwork();
    if (net.chainId !== CHAIN_ID) {
        document.getElementById('networkWarning').classList.remove('hidden');
        try {
            await window.ethereum.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: '0x' + CHAIN_ID.toString(16) }],
            });
            return true;
        } catch (e) {
            return false;
        }
    }
    document.getElementById('networkWarning').classList.add('hidden');
    return true;
}

async function connect() {
    try {
        if (typeof ethers === 'undefined') {
            alert("Library loading...");
            return;
        }
        
        showStatus("Connecting...");
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        provider = new ethers.providers.Web3Provider(window.ethereum);
        
        if (!await checkNetwork()) return;

        signer = provider.getSigner();
        userAddress = accounts[0];

        stakingContract = new ethers.Contract(STAKING_ADDR, STAKING_ABI, signer);
        usdtContract = new ethers.Contract(USDT_ADDR, ERC20_ABI, signer);

        updateUI();
        setInterval(updateUI, 15000);

        document.getElementById('connectBtn').innerText = userAddress.substring(0,6) + "...";
        document.querySelectorAll('button').forEach(b => b.disabled = false);
        showStatus("", false);
    } catch (error) {
        showStatus("", false);
    }
}

async function updateUI() {
    if (!userAddress) return;
    try {
        const [bal, data, dec] = await Promise.all([
            usdtContract.balanceOf(userAddress),
            stakingContract.users(userAddress),
            usdtContract.decimals()
        ]);
        document.getElementById('userAddress').innerText = userAddress;
        document.getElementById('walletBalance').innerText = ethers.utils.formatUnits(bal, dec);
        document.getElementById('stakedAmount').innerText = ethers.utils.formatUnits(data.amount, dec);
        document.getElementById('pendingRewards').innerText = ethers.utils.formatUnits(data.reward, dec);
    } catch (e) { }
}

function showStatus(msg, show = true) {
    const el = document.getElementById('txStatus');
    document.getElementById('txStatusMessage').innerText = msg;
    show ? el.classList.remove('hidden') : el.classList.add('hidden');
}

async function handleStake() {
    if (isProcessing) return;
    const val = document.getElementById('stakeAmount').value;
    if (!val || val < 1) return alert("Minimum stake 1 USDT");

    try {
        isProcessing = true;
        showStatus("Processing...");
        const dec = await usdtContract.decimals();
        const amt = ethers.utils.parseUnits(val, dec);
        const allow = await usdtContract.allowance(userAddress, STAKING_ADDR);

        if (allow.lt(amt)) {
            showStatus("Approving...");
            const tx = await usdtContract.approve(STAKING_ADDR, ethers.constants.MaxUint256);
            await tx.wait();
        }

        showStatus("Staking...");
        const tx2 = await stakingContract.stake(amt);
        await tx2.wait();
        
        showStatus("Successful!");
        setTimeout(() => showStatus("", false), 3000);
        updateUI();
    } catch (e) {
        showStatus("", false);
    } finally { isProcessing = false; }
}

async function handleClaim() {
    if (isProcessing) return;
    try {
        isProcessing = true;
        showStatus("Claiming...");
        const tx = await stakingContract.claim();
        await tx.wait();
        showStatus("Claimed!");
        setTimeout(() => showStatus("", false), 2000);
        updateUI();
    } catch (e) { showStatus("", false); }
    finally { isProcessing = false; }
}

async function handleUnstake() {
    if (isProcessing || !confirm("Unstake all?")) return;
    try {
        isProcessing = true;
        showStatus("Unstaking...");
        const tx = await stakingContract.unstake();
        await tx.wait();
        showStatus("Unstaked!");
        setTimeout(() => showStatus("", false), 2000);
        updateUI();
    } catch (e) { showStatus("", false); }
    finally { isProcessing = false; }
}

document.getElementById('connectBtn').addEventListener('click', connect);
document.getElementById('stakeBtn').addEventListener('click', handleStake);
document.getElementById('claimBtn').addEventListener('click', handleClaim);
document.getElementById('unstakeBtn').addEventListener('click', handleUnstake);
window.addEventListener('load', init);